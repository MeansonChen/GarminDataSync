import { BARK_FAIL_THRESHOLD_DEFAULT, BARK_NOTIFY_SUCCESS_DEFAULT } from '../constant';
import { isBarkConfigured, sendBark } from './bark';
import { getNotifyState, initDB, setNotifyState } from './sqlite';

const core = require('@actions/core');

// 一次增量同步的结果：新增上传成功 / 目标端已存在 / 上传失败 的条数
export interface SyncRunResult {
    newCount: number;
    duplicateCount: number;
    failedCount: number;
}

// 两个同步方向在通知标题里的名称。入口脚本的 runWithNotify label 和补历史完成通知（garmin_common.ts）共用这一份，避免两处各写一份而漂移
export const DIRECTION_LABEL = {
    CN2GLOBAL: 'Garmin CN -> Garmin Global',
    GLOBAL2CN: 'Garmin Global -> Garmin CN',
} as const;

// 两类失败分开计数：interrupt=同步中断（登录/key/网络/下载等抛错）；upload=同步跑完但有活动上传失败
export type FailureCategory = 'interrupt' | 'upload';

const CATEGORY_NAME: Record<FailureCategory, string> = {
    interrupt: '同步中断',
    upload: '部分上传失败',
};

export interface NotifyDeps {
    enabled: () => boolean;
    load: (scope: string, category: FailureCategory) => Promise<{ failures: number; notified: boolean }>;
    save: (scope: string, category: FailureCategory, failures: number, notified: boolean) => Promise<void>;
    send: (title: string, body: string) => Promise<boolean>;
    threshold: () => number;
    notifySuccess: () => boolean;
}

export interface RunNotifyOptions {
    // 通知标题里的方向，取 DIRECTION_LABEL 里的值（如 'Garmin CN -> Garmin Global'）
    label: string;
    // 通知标题里的动作，如 '同步' / '全量同步' / 'Wellness 同步' / '迁移'
    action: string;
    // 有值 = 增量同步类入口：失败按连续次数累计，达到 BARK_FAIL_THRESHOLD 才通知一次；
    // 缺省 = 手动迁移类入口：失败立即通知，不累计
    scope?: string;
}

export const getFailThreshold = (): number => {
    const raw = (process.env.BARK_FAIL_THRESHOLD ?? '').trim();
    if (!raw) {
        return BARK_FAIL_THRESHOLD_DEFAULT;
    }
    const value = /^[0-9]{1,6}$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(value) || value < 1) {
        console.warn(`[bark] BARK_FAIL_THRESHOLD=${raw} 无效（需要 >=1 的整数），改用默认值 ${BARK_FAIL_THRESHOLD_DEFAULT}`);
        return BARK_FAIL_THRESHOLD_DEFAULT;
    }
    return value;
};

export const isNotifySuccessEnabled = (): boolean => {
    const raw = (process.env.BARK_NOTIFY_SUCCESS ?? '').trim().toLowerCase();
    if (!raw) {
        return BARK_NOTIFY_SUCCESS_DEFAULT;
    }
    return ['1', 'true', 'yes', 'on'].includes(raw);
};

const errorMessage = (e: any): string => {
    const message = typeof e === 'string' ? e : (e?.message ?? String(e));
    return message || '未知错误';
};

let dbReady: Promise<void> | undefined;
const ensureDb = (): Promise<void> => {
    if (!dbReady) {
        // 初始化失败不缓存，下次调用重试
        dbReady = initDB().catch((e) => {
            dbReady = undefined;
            throw e;
        });
    }
    return dbReady;
};

export const defaultNotifyDeps = (): NotifyDeps => ({
    enabled: isBarkConfigured,
    load: async (scope, category) => {
        await ensureDb();
        return getNotifyState(scope, category);
    },
    save: async (scope, category, failures, notified) => {
        await ensureDb();
        await setNotifyState(scope, category, failures, notified);
    },
    send: sendBark,
    threshold: getFailThreshold,
    notifySuccess: isNotifySuccessEnabled,
});

// 通知相关的任何出错（数据库不可写、通知发不出去等）都只打印，绝不影响同步本身的结果和退出码
const guarded = async (name: string, fn: () => Promise<void>): Promise<void> => {
    try {
        await fn();
    } catch (e) {
        console.warn(`[bark] ${name}出错，已忽略: ${errorMessage(e)}`);
    }
};

// 记一次失败：连续次数 +1；第一次达到阈值时通知一次；之后继续失败保持静默。
// 通知没发出去（网络问题等）就不标记为已通知，下次失败时再试。
const recordFailure = async (
    deps: NotifyDeps,
    scope: string,
    category: FailureCategory,
    title: string,
    body: (failures: number) => string,
    fallbackBody: string,
): Promise<void> => {
    let state: { failures: number; notified: boolean };
    try {
        state = await deps.load(scope, category);
    } catch (e) {
        // 失败计数读不出来（数据库不可用）：没法判断是否已通知过，宁可这次直接通知，也不能让失败悄无声息
        console.warn(`[bark] 读取失败计数出错（${errorMessage(e)}），本次失败不累计，直接发送通知`);
        await deps.send(title, fallbackBody);
        return;
    }
    const failures = state.failures + 1;
    const threshold = deps.threshold();
    let notified = state.notified;
    const name = CATEGORY_NAME[category];
    if (notified) {
        // 已通知过：计数不再有用，也不写库——否则 Actions 里长期故障时，每次失败运行都会多出一个数据库提交
        console.log(`[bark] ${name}仍在失败，已通知过，保持静默`);
        return;
    }
    if (failures >= threshold) {
        try {
            notified = await deps.send(title, body(failures));
        } catch (e) {
            // 发送出错也要继续保存失败计数
            notified = false;
            console.warn(`[bark] 发送通知出错: ${errorMessage(e)}`);
        }
        console.log(notified
            ? `[bark] ${name}连续失败 ${failures} 次，已发送通知`
            : `[bark] ${name}连续失败 ${failures} 次，通知未发出，下次失败时重试`);
    } else {
        console.log(`[bark] ${name}连续失败 ${failures}/${threshold} 次，未达到通知次数`);
    }
    try {
        await deps.save(scope, category, failures, notified);
    } catch (e) {
        // 计数存不下来（数据库只读等）：次数永远累计不到阈值，所以没通知过的话这次直接通知
        console.warn(`[bark] 保存失败计数出错（${errorMessage(e)}），本次失败不累计`);
        if (!notified) {
            await deps.send(title, fallbackBody);
        }
    }
};

// 这些类别本轮没有失败：已通知过的合并成一条"已恢复"通知，没通知过的静默清零。
// 恢复通知没发出去就保留状态，下次成功时再试。
const resolveCategories = async (
    deps: NotifyDeps,
    scope: string,
    title: string,
    categories: FailureCategory[],
): Promise<void> => {
    const recovered: FailureCategory[] = [];
    for (const category of categories) {
        const state = await deps.load(scope, category);
        if (state.notified) {
            recovered.push(category);
        } else if (state.failures > 0) {
            await deps.save(scope, category, 0, false);
            console.log(`[bark] ${CATEGORY_NAME[category]}已恢复，失败计数清零（此前未达到通知次数，不发通知）`);
        }
    }
    if (recovered.length === 0) {
        return;
    }
    const names = recovered.map((c) => CATEGORY_NAME[c]).join('、');
    if (await deps.send(title, `${names}已恢复`)) {
        for (const category of recovered) {
            await deps.save(scope, category, 0, false);
        }
    } else {
        console.log('[bark] 恢复通知未发出，下次成功时重试');
    }
};

const onInterrupt = async (opts: RunNotifyOptions, message: string, deps: NotifyDeps): Promise<void> => {
    const title = `${opts.label} ${opts.action}运行失败了，快去检查！`;
    if (!opts.scope) {
        await deps.send(title, message);
        return;
    }
    if (!deps.enabled()) {
        return;
    }
    await recordFailure(
        deps,
        opts.scope,
        'interrupt',
        title,
        (n) => `已连续 ${n} 次失败：${message}`,
        `${message}（失败计数不可用，未能合并通知）`,
    );
};

const onCompleted = async (opts: RunNotifyOptions, result: SyncRunResult | void, deps: NotifyDeps): Promise<void> => {
    if (!opts.scope || !deps.enabled()) {
        return;
    }
    const scope = opts.scope;
    const failedCount = result ? result.failedCount : 0;
    // 跑完整轮就说明没有中断；只有返回了上传结果的入口（活动同步）才有"上传失败"这一类
    const categories: FailureCategory[] = result ? ['interrupt', 'upload'] : ['interrupt'];
    // 各步骤相互独立：前一步出错（例如数据库不可用）不能让后面的失败通知、成功通知也丢掉
    await guarded('恢复通知', () => resolveCategories(deps, scope, `${opts.label} ${opts.action}已恢复`, failedCount > 0 ? ['interrupt'] : categories));
    if (result && failedCount > 0) {
        await guarded('上传失败通知', () => recordFailure(
            deps,
            scope,
            'upload',
            `${opts.label} 部分活动上传失败，快去检查！`,
            (n) => `已连续 ${n} 次有活动上传失败，本次失败 ${failedCount} 条（新增 ${result.newCount} 条），失败的会在下次同步时重试`,
            `本次有 ${failedCount} 条活动上传失败（新增 ${result.newCount} 条）（失败计数不可用，未能合并通知）`,
        ));
    }
    if (result && result.newCount > 0 && deps.notifySuccess()) {
        const failNote = failedCount > 0 ? `，另有 ${failedCount} 条上传失败` : '';
        await guarded('成功通知', async () => {
            await deps.send(`${opts.label} 同步完成`, `新增 ${result.newCount} 条活动${failNote}`);
        });
    }
};

/**
 * 入口脚本的统一包装：执行任务，按结果发 Bark 通知，并保持原有的退出码行为（抛错 → setFailed + 退出码 1）。
 * 通知一定会等发完（或超时）才退出，不会再出现"请求还没发出去进程就结束"。
 * 上传部分失败不改退出码（任务正常返回），只影响失败计数。
 */
export const runWithNotify = async (
    opts: RunNotifyOptions,
    task: () => Promise<SyncRunResult | void>,
    deps: NotifyDeps = defaultNotifyDeps(),
    exit: (code: number) => void = (code) => process.exit(code),
): Promise<void> => {
    let result: SyncRunResult | void;
    try {
        result = await task();
    } catch (e) {
        const message = errorMessage(e);
        await guarded('失败通知', () => onInterrupt(opts, message, deps));
        core.setFailed(message);
        exit(1);
        return;
    }
    await guarded('通知', () => onCompleted(opts, result, deps));
};
