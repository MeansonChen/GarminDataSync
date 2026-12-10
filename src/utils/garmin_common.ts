import fs from 'fs';

import {
    DOWNLOAD_DIR,
    GARMIN_AUTO_HISTORY_DEFAULT,
    GARMIN_URL_DEFAULT,
} from '../constant';
import { GarminClientType } from './type';
import { attachLogFile } from './migration_logger';
import { isBarkConfigured, sendBark } from './bark';
import { getSyncCursor, setSyncCursor } from './sqlite';
import { DIRECTION_LABEL, SyncRunResult } from './sync_notify';
import _ from 'lodash';
const decompress = require('decompress');

/**
 * 从上传错误里取 HTTP 状态码（取不到返回 undefined）：
 * 库（@gooin/garmin-connect）抛的是普通 Error，message 形如 `ERROR: (<status>), <statusText>, <JSON 响应体>`，没有 response；
 * axios 原生错误则有 response.status，message 为 `Request failed with status code <status>`。
 * 只从 message 开头或 response.status 取，不在响应体里找数字（uploadId、Ray ID 等可能含 409）。
 */
const getUploadErrorStatus = (error: any): number | undefined => {
    const fromResponse = Number(error?.response?.status);
    if (Number.isInteger(fromResponse) && fromResponse > 0) {
        return fromResponse;
    }
    const message = typeof error?.message === 'string' ? error.message : '';
    const matched = /^ERROR: \((\d+)\)/.exec(message) ?? /Request failed with status code (\d+)/.exec(message);
    return matched ? Number(matched[1]) : undefined;
};

/**
 * 是否"该活动在对方服务器已存在"的重复错误：
 * - 能取到状态码时只认 409（409 → 重复，其余一律算失败，即使响应体里出现 "Duplicate Activity" 字样）；
 *   误把真正的失败当成重复，游标会照常推进，该活动此后不再重试
 * - 取不到状态码（非库错误、非 axios 错误）时，才用 "Duplicate Activity" 文本兜底
 */
const isDuplicateUploadError = (error: any): boolean => {
    const status = getUploadErrorStatus(error);
    if (status !== undefined) {
        return status === 409;
    }
    return String(error?.response?.data ?? error?.data ?? error).includes('Duplicate Activity');
};

/**
 * 上传 .fit file
 * @param fitFilePath
 * @param client
 */
export const uploadGarminActivity = async (fitFilePath: string, client: GarminClientType): Promise<{ status: 'uploaded' | 'duplicate' | 'error'; error?: any }> => {
    if (!fs.existsSync(DOWNLOAD_DIR)) {
        fs.mkdirSync(DOWNLOAD_DIR);
    }
    // 这里临时接管 console.error，过滤以 `HTTP Error` 开头的日志——那是旧版库在抛错前打印的完整响应体。
    // 当前锁定版本的 @gooin/garmin-connect（HttpClient.handleHttpError）打印的是 `ERROR: (<status>), ...`，不会命中该过滤，
    // 所以重复上传（409）时仍会向 stderr 打一行。过滤条件是既有行为，不在本次改动范围内。
    const originalConsoleError = console.error;
    console.error = ((...args: any[]) => {
        if (String(args?.[0]).startsWith('HTTP Error')) {
            return;
        }
        originalConsoleError(...args);
    }) as typeof console.error;
    try {
        await client.uploadActivity(fitFilePath);
        return { status: 'uploaded' };
    } catch (error) {
        // 409（Duplicate Activity）说明该活动对方服务器已存在（重复迁移/同步时的正常情况），跳过即可
        if (isDuplicateUploadError(error)) {
            return { status: 'duplicate' };
        }
        return { status: 'error', error };
    } finally {
        console.error = originalConsoleError;
        // 上传结束后清理解压出来的 .fit 临时文件，避免 garmin_fit_files 目录无限累积
        try {
            fs.unlinkSync(fitFilePath);
        } catch (e) {
            // 文件已被删除或不存在时忽略
        }
    }
};

/**
 * 截断过长的错误文本（按字符，超出加 …）。库的下载请求用 arraybuffer，错误消息里的响应体是 JSON.stringify(Buffer)，
 * 一次 404 页面就能让消息达上万字符，进日志/通知前要限长，同时保留开头的状态码部分
 */
export const truncateErrorText = (text: string, max = 300): string => {
    const chars = Array.from(String(text));
    return chars.length > max ? `${chars.slice(0, max).join('')}…` : String(text);
};

/**
 * 迁移函数（migrateGarmin*Activities2Garmin*）的返回值：total 为本次处理的活动总数
 */
export interface MigrateRunResult {
    total: number;
    uploaded: number;
    duplicate: number;
    failed: number;
}

export interface MigrateOptions {
    // true：忽略 GARMIN_MIGRATE_START 与 GARMIN_MIGRATE_AUTO_PAGE=false，强制从最新一条开始、自动翻页到底（自动补历史使用）
    full?: boolean;
}

let autoHistoryInvalidWarned = false;

/**
 * 是否开启"首次同步前自动补历史"（GARMIN_AUTO_HISTORY，默认关闭）。
 * 每次调用都读取环境变量；留空/未设置时用 constant.ts 里的默认值；只有 true/1/yes/on（大小写不敏感）算开启；
 * 写错的值（如 true;、"true"）按关闭处理并警告一次。
 */
export const isGarminAutoHistoryEnabled = (): boolean => {
    const raw = ((process.env.GARMIN_AUTO_HISTORY ?? '').trim() || GARMIN_AUTO_HISTORY_DEFAULT).trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(raw)) {
        return true;
    }
    // 明确的关闭值（含未设置/留空）完全静默；其余写错的值（如 true; / "true" / ture）按关闭处理，但警告一次，避免静默不生效
    if (raw !== '' && !['false', '0', 'no', 'off'].includes(raw) && !autoHistoryInvalidWarned) {
        autoHistoryInvalidWarned = true;
        console.warn(`警告：GARMIN_AUTO_HISTORY 的值无效，按关闭处理；docker --env-file 不会去掉引号和分号，请写成不带引号和分号的 true 或 false（当前值: ${JSON.stringify(raw.slice(0, 20))}）`);
    }
    return false;
};

export const mergeSyncRunResult = (a: SyncRunResult, b: SyncRunResult): SyncRunResult => ({
    newCount: a.newCount + b.newCount,
    duplicateCount: a.duplicateCount + b.duplicateCount,
    failedCount: a.failedCount + b.failedCount,
});

export interface AutoHistoryParams {
    direction: 'CN2GLOBAL' | 'GLOBAL2CN';
    sourceClient: GarminClientType;
    // 迁移日志名（migration_logger 里的 MIGRATE_*_LOG_NAME），让补历史的日志同样落到 log/ 目录
    logName: string;
    // 现有的迁移函数（由调用方传入，避免 garmin_common 反向依赖 garmin_cn / garmin_global）
    migrate: (options: MigrateOptions) => Promise<MigrateRunResult>;
    // 历史迁移完成通知的发送函数（可注入，测试用）。缺省：配置了 BARK_KEY 才用 sendBark 发送，否则什么都不做、不联网
    notify?: (title: string, body: string) => Promise<unknown>;
}

export interface AutoHistoryOutcome {
    // 补历史的结果，由调用方并入同步结果：未触发、或补历史成功时全为 0（成功时的历史条数由"历史迁移完成"通知单独报告，
    // 不并入本轮的"新增 N 条"）；有失败时带历史迁移的 uploaded/duplicate/failed
    result: SyncRunResult;
    // true：补历史有失败，调用方应跳过本次增量同步，直接返回 result
    skipIncremental: boolean;
}

// attachLogFile 会改写 process.stdout.write，同一进程只应调用一次
let autoHistoryLogAttached = false;

const DIRECTION_NAME: Record<AutoHistoryParams['direction'], string> = {
    CN2GLOBAL: '国区 → 国际区',
    GLOBAL2CN: '国际区 → 国区',
};

const defaultHistoryNotify = async (title: string, body: string): Promise<unknown> =>
    isBarkConfigured() ? sendBark(title, body) : undefined;

/**
 * 发"历史迁移完成"里程碑通知。通知出错（抛错/没发出去/超时）都只打印，绝不影响补历史的返回值、游标和之后的增量同步；
 * 默认实现最多被 sendBark 的 5 秒超时拖慢，没配置 BARK_KEY 时不联网。
 * 与日常"新增 N 条活动"通知（BARK_NOTIFY_SUCCESS）无关，也不读写 garmin_notify_state。
 */
const notifyHistoryDone = async (params: AutoHistoryParams, migrated: MigrateRunResult): Promise<void> => {
    const title = `${DIRECTION_LABEL[params.direction]} 历史迁移完成`;
    const body = `共 ${migrated.total} 条：新上传 ${migrated.uploaded}，已存在跳过 ${migrated.duplicate}；之后每轮增量同步`;
    try {
        const sent = await (params.notify ?? defaultHistoryNotify)(title, body);
        if (sent === false) {
            console.warn('自动补历史：历史迁移完成通知未发出，不影响同步');
        }
    } catch (e) {
        console.warn(`自动补历史：历史迁移完成通知出错，已忽略: ${e?.message ?? e}`);
    }
};

/**
 * 首次同步前自动补齐历史（可选，GARMIN_AUTO_HISTORY=true）。两个同步方向共用。
 * 当且仅当 开关开启 且 该方向没有同步游标 时才执行，其余情况什么都不做（不调用 Garmin API、不写库；
 * 开关开启且已有游标时只会读一次游标，开关关闭时连游标都不读）：
 * 1. 迁移开始前先取源端最新一条活动的 startTimeLocal 作为 latest
 * 2. 调用迁移函数（full: true）对全部历史做"比对 + 上传"
 * 3. 无失败：游标设为 latest，游标写入成功后立刻发一条"历史迁移完成"通知（有 Bark 配置才发，见 notifyHistoryDone），
 *    调用方接着做原有增量同步（只会处理迁移期间新产生的活动）。必须紧跟在写游标之后、不能留给调用方：游标一旦写入，
 *    下一轮就不会再补历史，之后增量同步若抛错而通知还没发，这条通知就永远丢了（游标存在后不再补历史，所以每个方向正常只发一次；
 *    游标没保存下来时会重复补历史并重发）。
 *    历史条数只在这条通知里报告，返回的 result 为全 0
 * 4. 有失败：不设游标，调用方跳过本次增量同步（否则增量同步会以目标端最新活动为基线并写入游标，失败条目将永远不会重试）；
 *    下一轮仍没有游标，会再次补历史，已成功的被比对跳过，只重试失败的；不发"历史迁移完成"通知，返回的 result 仍带历史迁移的 uploaded/duplicate/failed
 * 迁移过程中抛错则原样抛出，不设游标。
 */
export const autoMigrateHistoryBeforeSync = async (params: AutoHistoryParams): Promise<AutoHistoryOutcome> => {
    const none: AutoHistoryOutcome = { result: { newCount: 0, duplicateCount: 0, failedCount: 0 }, skipIncremental: false };
    if (!isGarminAutoHistoryEnabled()) {
        return none;
    }
    const cursor = await getSyncCursor(params.direction);
    if (cursor?.lastSyncStartTime) {
        return none;
    }

    // 必须在迁移开始之前取：迁移期间新产生的活动晚于 latest，交给之后的增量同步
    const firstPage = await params.sourceClient.getActivities(0, 1);
    const newest = Array.isArray(firstPage) ? firstPage[0] : undefined;
    if (!newest) {
        // 源端为空（列表为空或不是数组）：不迁移，也不创建 log 文件（否则每次同步都会白生成一个只有启动行的日志）
        console.log('自动补历史：源端没有任何活动，无需补历史，继续原有增量同步');
        return none;
    }
    const latest = newest.startTimeLocal;
    if (!latest) {
        // 列表非空但最新一条没有开始时间：不能当成"源端没有活动"继续增量（增量会以目标端最新活动为基线，历史被悄悄跳过）
        throw new Error('自动补历史异常：源端最新一条活动缺少 startTimeLocal，已中止且未记录游标');
    }

    // 确认真的要补历史才创建日志文件
    if (!autoHistoryLogAttached) {
        autoHistoryLogAttached = true;
        try {
            attachLogFile(params.logName);
        } catch (e) {
            // 日志文件建不出来（目录不可写、磁盘满等）不能影响补历史本身：只警告，日志照常输出到控制台
            console.warn(`警告：迁移日志文件创建失败，补历史日志只输出到控制台: ${e?.message ?? e}`);
        }
    }
    console.log(`自动补历史：已开启 GARMIN_AUTO_HISTORY，且 ${DIRECTION_NAME[params.direction]} 没有同步游标，先补齐全部历史活动（耗时较长，约每条 4~6 秒），完成后继续增量同步`);

    const migrated = await params.migrate({ full: true });
    const result: SyncRunResult = { newCount: migrated.uploaded, duplicateCount: migrated.duplicate, failedCount: migrated.failed };
    if (migrated.failed > 0) {
        console.log(`自动补历史：历史迁移有失败（共处理 ${migrated.total} 条，新上传 ${migrated.uploaded}，重复跳过 ${migrated.duplicate}，失败 ${migrated.failed}），游标未记录，下次同步会再次尝试补齐（已成功的会被比对跳过）；本次跳过增量同步`);
        return { result, skipIncremental: true };
    }
    if (migrated.total === 0) {
        // 源端明明有最新活动却一条都没迁移（GARMIN_MIGRATE_NUM=0、接口前后不一致等）：不能继续增量同步，
        // 否则增量会以目标端最新活动为基线并自己写游标，基线之前的历史就被悄悄跳过。抛错让入口记为"同步中断"
        throw new Error('自动补历史异常：源端有活动，但迁移没有取到任何活动，已中止且未记录游标');
    }
    await setSyncCursor(params.direction, latest);
    console.log(`自动补历史完成：共处理 ${migrated.total} 条（新上传 ${migrated.uploaded}，重复跳过 ${migrated.duplicate}），已记录同步游标 【 ${latest} 】，继续增量同步`);
    await notifyHistoryDone(params, migrated);
    return { result: none.result, skipIncremental: false };
};

let lastProgressLogAt = 0;

/**
 * 进度展示：页尾或每 60 秒心跳打一行普通日志，任何日志介质（终端/docker logs/CI/文件）行为一致
 */
export const printMigrationProgress = (
    processed: number,
    total: number,
    act: { activityName?: string; startTimeLocal?: string; activityId?: string | number },
    status?: 'uploaded' | 'duplicate' | 'error',
    logLine = false,
) => {
    const pct = Math.min(100, total > 0 ? Math.round((processed / total) * 100) : 100);
    const barLen = 20;
    const filled = Math.min(barLen, total > 0 ? Math.round((processed / total) * barLen) : barLen);
    const bar = '█'.repeat(filled) + '░'.repeat(barLen - filled);
    const STATUS_TEXT: Record<string, string> = { uploaded: '✓ 已上传', duplicate: '⏭ 重复跳过', error: '✗ 失败' };
    const statusText = status ? STATUS_TEXT[status] ?? '' : '';
    const line = `[迁移进度] ${bar} ${processed}/${total} (${pct}%) ${statusText} 当前: 【${act?.activityName}】 ${act?.startTimeLocal} 活动ID: ${act?.activityId}`;
    // 不用 \r 原地刷新：docker logs / 日志面板等介质会把 \r 拆成碎片行。
    // 改为普通行：页尾（logLine=true）打一行；页面耗时较长时每 60 秒心跳一行。
    if (logLine || Date.now() - lastProgressLogAt >= 60000) {
        console.log(line);
        lastProgressLogAt = Date.now();
    }
};

/**
 * 下载 garmin 活动原始数据，并解压保存到本地
 * @param activityId
 * @param client GarminClientType
 */
export const downloadGarminActivity = async (activityId, client: GarminClientType): Promise<string> => {
    if (!fs.existsSync(DOWNLOAD_DIR)) {
        fs.mkdirSync(DOWNLOAD_DIR);
    }
    const activity = await client.getActivity({ activityId: activityId });
    await client.downloadOriginalActivityData(activity, DOWNLOAD_DIR);
    const originZipFile = DOWNLOAD_DIR + '/' + activityId + '.zip';
    const baseFilePath = `${DOWNLOAD_DIR}/`;
    const unzipped = await decompress(originZipFile, DOWNLOAD_DIR);
    // 解压完成后清理原始 zip（.fit 由 uploadGarminActivity 上传后清理）
    try {
        fs.unlinkSync(originZipFile);
    } catch (e) {
        // 删除失败忽略，不影响后续流程
    }
    const unzippedFileName = unzipped?.[0].path;
    const path = baseFilePath + unzippedFileName;
    console.log('downloadGarminActivity - path:', path)
    return path;
};

export const getGarminStatistics = async (client: GarminClientType): Promise<Record<string, any>> => {
    // Get a list of default length with most recent activities
    const acts = await client.getActivities(0, 10);
    // console.log('acts', acts);

    //  跑步 typeKey: 'running'
    //  操场跑步 typeKey: 'track_running'
    //  跑步机跑步 typeKey: 'treadmill_running'
    //  沿街跑步 typeKey: 'street_running'

    // 包含running关键字的都算
    const recentRunningAct = _.filter(acts, act => act?.activityType?.typeKey?.includes('running'))[0];
    if (!recentRunningAct) {
        throw new Error('最近 10 条活动中没有跑步记录，无法获取跑步统计数据');
    }
    console.log('recentRunningAct type: ', recentRunningAct.activityType?.typeKey);

    const {
        activityId, // 活动id
        activityName, // 活动名称
        startTimeLocal, // 活动开始时间
        distance, // 距离
        duration, // 时间
        averageSpeed, // 平均速度 m/s
        averageHR, // 平均心率
        maxHR, // 最大心率
        averageRunningCadenceInStepsPerMinute, // 平均每分钟步频
        aerobicTrainingEffect, // 有氧效果
        anaerobicTrainingEffect, // 无氧效果
        avgGroundContactTime, // 触地时间
        avgStrideLength, // 步幅
        vO2MaxValue, // VO2Max
        avgVerticalOscillation, // 垂直振幅
        avgVerticalRatio, // 垂直振幅比
        avgGroundContactBalance, // 触地平衡
        trainingEffectLabel, // 训练效果
        activityTrainingLoad, // 训练负荷
    } = recentRunningAct;

    const pace = 1 / (averageSpeed / 1000 * 60);
    const pace_min = Math.floor(1 / (averageSpeed / 1000 * 60));
    const pace_second = (pace - pace_min) * 60;
    // 秒数小于10前面添加0， 如01，避免谷歌表格识别不成分钟数。  5:9 -> 5:09
    const pace_second_text = pace_second < 10 ? '0' + pace_second.toFixed(0) : pace_second.toFixed(0);
    // console.log('pace', pace);
    // console.log('pace_min', pace_min);
    // console.log('pace_second', pace_second);

    return {
        activityId, // 活动id
        activityName, // 活动名称
        startTimeLocal, // 活动开始时间
        distance, // 距离
        duration, // 持续时间
        // averageSpeed 是 m/s
        averageSpeed, // 速度
        averagePace: pace,  // min/km
        averagePaceText: `${pace_min}:${pace_second_text}`,  // min/km
        averageHR, // 平均心率
        maxHR, // 最大心率
        averageRunningCadenceInStepsPerMinute, // 平均每分钟步频
        aerobicTrainingEffect, // 有氧效果
        anaerobicTrainingEffect, // 无氧效果
        avgGroundContactTime, // 触地时间
        avgStrideLength, // 步幅
        vO2MaxValue, // 最大摄氧量
        avgVerticalOscillation, // 垂直振幅
        avgVerticalRatio, // 垂直振幅比
        avgGroundContactBalance, // 触地平衡
        trainingEffectLabel, // 训练效果
        activityTrainingLoad, // 训练负荷
        activityURL: GARMIN_URL_DEFAULT.ACTIVITY_URL + activityId, // 活动链接
    };
    // const detail = await GCClient.getActivity(recentRunningAct);
    // console.log('detail', detail);
};
