#!/bin/sh
# Docker 入口脚本（仅使用 POSIX sh 特性，镜像里只有 busybox ash）。
#
# 默认原样 exec 传入的命令（即 CMD / compose 的 command）：行为、退出码、信号与此前一致
# （仅丢失 node 基础镜像入口脚本对“以 - 开头的参数 / 非命令”自动补 node 的兜底，本项目不使用）。
# 仅当命令是 `yarn sync_*` 且设置了有效的 SYNC_INTERVAL_MINUTES（正整数，单位分钟）时，才由本脚本循环调度：
# 先立即同步一次，之后每次运行结束后等待指定分钟数再运行下一次。
#   SYNC_INTERVAL_MINUTES 未设置 / 空 / 0 ：不循环，跑一次就退出
#   SYNC_INTERVAL_MINUTES 为正整数         ：循环
#   其他值                                 ：报错并以非零退出（仅在命令是 yarn sync_* 时检查）

[ "$#" -gt 0 ] || { echo "[scheduler] 错误：没有指定要执行的命令" >&2; exit 64; }

# 只有 `yarn sync_*` 才可能循环；migrate_*、export_garmin_sessions 和任意自定义命令一律原样执行
case "$1" in
  yarn)
    case "${2:-}" in
      sync_*) ;;
      *) exec "$@" ;;
    esac
    ;;
  *) exec "$@" ;;
esac

log() {
  printf '[scheduler] %s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

invalid_interval() {
  log "错误：SYNC_INTERVAL_MINUTES 的值「${SYNC_INTERVAL_MINUTES}」无效，应为不超过 7 位的正整数（分钟），留空或 0 表示不循环；注意 .env 里的值不要加引号、不要以分号结尾（docker --env-file 会原样保留）" >&2
  exit 2
}

interval=${SYNC_INTERVAL_MINUTES-}
case $interval in
  '') exec "$@" ;;
  *[!0-9]*) invalid_interval ;;
esac
# 去掉前导 0（shell 算术会把 08 之类当成八进制）；全是 0 等同于 0，不循环
while [ "${interval#0}" != "$interval" ]; do
  interval=${interval#0}
done
[ -n "$interval" ] || exec "$@"
# 限制位数，避免算术溢出
[ "${#interval}" -le 7 ] || invalid_interval

sleep_secs=$((interval * 60))
stopping=0
child=
run_rc=0

# 收到 SIGTERM（docker stop）/ SIGINT 时：终止正在运行的子进程（yarn 或 sleep），主循环随后退出
on_stop() {
  stopping=1
  [ -z "$child" ] || kill "$child" 2>/dev/null
  return 0
}
trap on_stop TERM INT

# 在后台运行命令并 wait：前台命令运行期间 shell 不会处理 trap，放后台 wait 才能在收到信号时立即响应。结果放在 run_rc
run_bg() {
  "$@" &
  child=$!
  [ "$stopping" -eq 0 ] || kill "$child" 2>/dev/null
  wait "$child"
  run_rc=$?
  # wait 被信号打断时子进程可能还没退出：继续等它真正退出，避免遗留子进程
  while kill -0 "$child" 2>/dev/null; do
    wait "$child"
    run_rc=$?
  done
  child=
}

fmt_time() {
  date -d "@$1" '+%Y-%m-%d %H:%M:%S' 2>/dev/null ||
    date -r "$1" '+%Y-%m-%d %H:%M:%S' 2>/dev/null ||
    printf '未知'
}

log "定时同步已启用：每轮运行结束后等待 ${interval} 分钟再运行下一轮，命令：$*"
round=0
while [ "$stopping" -eq 0 ]; do
  round=$((round + 1))
  log "第 ${round} 轮开始"
  run_bg "$@"
  [ "$stopping" -eq 0 ] || break
  if [ "$run_rc" -eq 0 ]; then
    log "第 ${round} 轮结束（退出码 0）"
  else
    log "第 ${round} 轮结束：失败（退出码 ${run_rc}），容器不退出，下个周期重试"
  fi
  log "下次运行时间：$(fmt_time "$(($(date +%s) + sleep_secs))")（${interval} 分钟后）"
  run_bg sleep "$sleep_secs"
done

log "收到停止信号，已终止子进程，退出"
exit 0
