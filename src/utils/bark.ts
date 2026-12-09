import axios from 'axios';
import { BARK_KEY_DEFAULT, BARK_SERVER_DEFAULT } from '../constant';

// 单次通知请求的总时限（含 DNS、连接、响应）；通知失败只打印，不影响同步本身
const BARK_TIMEOUT_MS = 5000;
const MAX_BODY_LENGTH = 300;
const MAX_RESPONSE_BYTES = 1024 * 1024;

const envValue = (name: string): string => (process.env[name] ?? '').trim();

const getBarkKey = (): string => envValue('BARK_KEY') || BARK_KEY_DEFAULT.trim();

const getBarkServer = (): string => (envValue('BARK_SERVER') || BARK_SERVER_DEFAULT).replace(/\/+$/, '');

// 标题和正文放在 URL 路径里。错误信息常含 URL 或文件路径里的 "/"，即使编码成 %2F，部分 Bark 服务端
// 解码后仍会把它当成路径分隔符而匹配不上路由，所以先换成全角斜杠，其余字符照常编码。
const pathSegment = (text: string): string => encodeURIComponent(wellFormed(text).replace(/\//g, '／'));

// 孤立的代理字符（例如表情符号被截成一半）会让 encodeURIComponent 抛 URIError，先替换成 U+FFFD
const REPLACEMENT_CHAR = String.fromCharCode(0xfffd);
const wellFormed = (text: string): string =>
    text.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, REPLACEMENT_CHAR);

// 按字符（码点）而不是按 UTF-16 单元截断，避免把一个字符切成两半
const truncate = (text: string, max: number): string => {
    const chars = Array.from(text);
    return chars.length > max ? `${chars.slice(0, max).join('')}…` : text;
};

const redactKey = (text: string, key: string): string =>
    text.split(key).join('***').split(encodeURIComponent(key)).join('***');

export const isBarkConfigured = (): boolean => getBarkKey() !== '';

/**
 * 发送一条 Bark 通知，返回是否发送成功。永不抛错；没配置 BARK_KEY 时直接返回 false。
 * 必须 await：脚本随后会立刻退出，不等待的话请求根本发不出去。
 * 日志里不打印 key 和完整 URL。
 */
export const sendBark = async (title: string, body: string): Promise<boolean> => {
    const key = getBarkKey();
    if (!key) {
        return false;
    }
    const server = getBarkServer();
    if (!/^https?:\/\//i.test(server)) {
        console.warn('[bark] BARK_SERVER 必须以 http:// 或 https:// 开头，已跳过通知');
        return false;
    }
    try {
        // 格式错误的地址（如端口写错）交给 axios 的话，Node 的报错信息会带出完整 URL（含 key），先自己校验。
        // 带 ?、# 或空白的地址（比如 .env 行尾写了 "# 注释"）会让 key 发不到该去的路径，服务端若仍回 2xx 就会被误判为发送成功，同样拒绝
        // 直接检查原始字符串：单独一个结尾的 ? 或 # 解析后 search/hash 是空串，查 URL 对象会漏掉。
        // axios 0.24 发请求用的是旧式 url.parse，对分号、引号、花括号等字符的处理和 new URL 不一致（地址会被悄悄截断或改写），
        // 所以只放行可打印 ASCII，并排除这些容易出现在 .env 误配里的字符（比如 docker --env-file 保留的行尾分号和引号）
        new URL(server);
        if (/[^\x21-\x7E]|[?#;"'`{}<>|\\^]/.test(server)) {
            throw new Error('invalid');
        }
    } catch (e) {
        console.warn('[bark] BARK_SERVER 格式不正确（地址里不要带 ?、#、空格、分号、引号等特殊字符，也不要有中文），已跳过通知');
        return false;
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, BARK_TIMEOUT_MS);
    try {
        // 拼 URL 也放在 try 里：任何编码异常都只算"发送失败"，不能让调用方抛错
        const url = `${server}/${encodeURIComponent(key)}/${pathSegment(title)}/${pathSegment(truncate(body, MAX_BODY_LENGTH))}`;
        await axios.get(url, {
            timeout: BARK_TIMEOUT_MS,
            signal: controller.signal,
            // 不跟随重定向（key 在路径里，不能被转发到别处）；限制响应体大小，避免异常服务端拖垮进程
            maxRedirects: 0,
            maxContentLength: MAX_RESPONSE_BYTES,
        });
        console.log(`[bark] 已发送通知: ${title}`);
        return true;
    } catch (e) {
        // 个别底层错误信息会带出请求 URL，打印前把 key（原文和编码后）都替换掉
        const reason = timedOut ? `超过 ${BARK_TIMEOUT_MS / 1000} 秒未响应` : redactKey(e?.message || e?.code || e?.errors?.[0]?.message || e?.name || String(e), key);
        console.warn(`[bark] 通知发送失败: ${reason}`);
        return false;
    } finally {
        clearTimeout(timer);
    }
};
