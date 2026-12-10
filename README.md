# 佳明运动数据同步与采集工具



![workflow](./assets/workflow.png)

<a style="display:inline-block;background-color:#FC5200;color:#fff;padding:5px 10px 5px 30px;font-size:11px;font-family:Helvetica, Arial, sans-serif;white-space:nowrap;text-decoration:none;background-repeat:no-repeat;background-position:10px center;border-radius:3px;background-image:url('https://badges.strava.com/logo-strava-echelon.png')" href='https://strava.com/athletes/84396978' target="_clean">
  关注作者Strava
  <img src='https://badges.strava.com/logo-strava.png' alt='Strava' style='margin-left:2px;vertical-align:text-bottom' height=13 width=51 />
</a>



[![](https://img.shields.io/badge/-Telegram-%2326A5E4?style=flat-square&logo=telegram&logoColor=ffffff)](https://t.me/garmindailysync)
## 【2026-6说明】github actions 新fork的无法使用了。
佳明做了限制，对github actions方式运行会出现429限制登录的情况，目前无法解决，推荐让claude或者其他agent将本项目拉到本地去运行。

## 【2025-12说明】开启了ECG功能的说明
开通了ECG功能的佳明账号，因为登录佳明时需要提供验证码，开通ECG后，这个验证码无法关闭，github上要中途要输入一次验证码，本同步脚本无法支持，下方的Web版本做了兼容，可以使用。 

## Web版本
如果你不熟悉代码，强烈推荐使用这个版本，在网页上填入账号点击就能同步数据，简洁好用，**运动数据同步永久免费**。也增加了目前独有的炫酷3D热图，注册可领取7天Max试用，生成热图查看。
[https://dailysync.cn/](https://dailysync.cn/)
<img width="480" height="300" alt="dailysync cn 1" src="https://github.com/user-attachments/assets/9a5533bc-b96f-461b-84ac-bd2c090f40c4" />
<img width="500" height="300" alt="dailysync cn 2" src="https://github.com/user-attachments/assets/8ba6fee0-f542-4b9f-a600-fff6e82d8668" />
## App 下载
https://dailysync.cn/download

## 其他仓库备份
gitlab: 
[https://gitlab.com/gooin/dailysync](https://gitlab.com/gooin/dailysync)

github:
[https://github.com/gooin/dailysync-rev](https://github.com/gooin/dailysync-rev)

## Docker版本
如果你懂一点代码，会使用 docker 可以使用此方案。

### 拉取代码
目前没有提供打包好的镜像，需要拉取下来自行打包使用
```shell
git clone https://github.com/gooin/dailysync-rev.git
```
### 修改配置文件
复制模板文件为 `.env`（`cp .env.example .env`），按注释填入信息。Docker 运行会通过 `docker-compose.yml` 的 `env_file` 读取 `.env`；本地 `yarn` 运行也会自动读取项目根目录的 `.env`。

```dotenv
# 佳明中国区账号密码，对应 https://connect.garmin.cn/
GARMIN_USERNAME=example@example.com
GARMIN_PASSWORD=password

# 佳明国际区账号密码，对应 https://connect.garmin.com/
GARMIN_GLOBAL_USERNAME=example@example.com
GARMIN_GLOBAL_PASSWORD=password

# 活动历史迁移配置：每次迁移多少条活动，以及从第几条活动开始
GARMIN_MIGRATE_NUM=100
GARMIN_MIGRATE_START=0

# Wellness 健康数据同步配置，默认关闭；需要同步步数、睡眠、HRV、压力等健康数据时改为 true
# 注意：目标账号需要先人工绑定/连接一台支持健康数据的 Garmin 设备，否则上传会报 419
GARMIN_SYNC_WELLNESS=false

# 日常同步时检查最近几天的健康数据
GARMIN_WELLNESS_SYNC_DAYS=1

# 历史迁移健康数据天数；0 表示不迁移历史健康数据
GARMIN_WELLNESS_MIGRATE_DAYS=0

# 历史迁移从今天往前跳过多少天开始；0 表示从今天开始
GARMIN_WELLNESS_MIGRATE_START_DAYS=0
```

| 参数 | 说明 | 默认 |
|---|---|---|
| `GARMIN_USERNAME` / `GARMIN_USERNAME_DEFAULT` | 国区账号 | 空 |
| `GARMIN_PASSWORD` / `GARMIN_PASSWORD_DEFAULT` | 国区密码 | 空 |
| `GARMIN_GLOBAL_USERNAME` / `GARMIN_GLOBAL_USERNAME_DEFAULT` | 国际区账号 | 空 |
| `GARMIN_GLOBAL_PASSWORD` / `GARMIN_GLOBAL_PASSWORD_DEFAULT` | 国际区密码 | 空 |
| `GARMIN_MIGRATE_NUM` / `GARMIN_MIGRATE_NUM_DEFAULT` | 迁移每页条数（自动翻页直到迁完） | 100 |
| `GARMIN_MIGRATE_START` / `GARMIN_MIGRATE_START_DEFAULT` | 从第几条活动开始迁移（1=最新一条，0 或不填=全部；断点续传时填上次迁到的序号） | 0 |
| `GARMIN_MIGRATE_AUTO_PAGE` | 自动翻页开关：`true`/不填=自动翻页直到迁完；`false`=只跑一批（从 START 起 NUM 条，调试用） | true |
| `GARMIN_SYNC_NUM` / `GARMIN_SYNC_NUM_DEFAULT` | 增量同步每页拉取的条数。同步是增量的：每次同步完成后把最后同步到的活动时间记录在 `db/garmin.db`，下次从该游标位置翻页取新增活动，一次新增任意多条都不会漏；只影响单次拉取条数，不再有"只检查最近 10 条"的限制 | 10 |
| `GARMIN_AUTO_HISTORY` / `GARMIN_AUTO_HISTORY_DEFAULT` | 首次同步前自动补齐历史活动的开关（`true`/`1`/`yes`/`on` 开启，其余一律关闭，默认关闭）。开启后，某个同步方向还没有同步游标（通常是第一次同步；`db/garmin.db` 被删除、或 `docker run` 没挂载 /app/db 时每次运行都算）时，会先迁移全部历史活动再继续增量同步，不用再手动跑 `migrate_garmin_*`（Wellness 历史除外），见下文「首次同步前自动补历史」 | false |
| `GARMIN_CN_PERSONAL_API_KEY` / `GARMIN_CN_PERSONAL_API_KEY_DEFAULT` | 国区 Personal API Key（可选）。配置后国区作为**数据来源**时用 key 获取数据，见下文「使用 Personal API Key 获取数据」 | 空 |
| `GARMIN_GLOBAL_PERSONAL_API_KEY` / `GARMIN_GLOBAL_PERSONAL_API_KEY_DEFAULT` | 国际区 Personal API Key（可选），用法同上 | 空 |
| `GARMIN_SYNC_WELLNESS` / `GARMIN_SYNC_WELLNESS_DEFAULT` | Wellness 健康数据同步开关（`true`/`false`，默认关闭） | false |
| `GARMIN_WELLNESS_SYNC_DAYS` / `GARMIN_WELLNESS_SYNC_DAYS_DEFAULT` | 日常同步时检查最近几天的健康数据 | 1 |
| `GARMIN_WELLNESS_MIGRATE_DAYS` / `GARMIN_WELLNESS_MIGRATE_DAYS_DEFAULT` | 历史迁移健康数据天数（0 表示不迁移） | 0 |
| `GARMIN_WELLNESS_MIGRATE_START_DAYS` / `GARMIN_WELLNESS_MIGRATE_START_DAYS_DEFAULT` | 历史健康数据迁移跳过的起始天数（0 表示从今天开始） | 0 |
| `BARK_KEY` | Bark 设备 key。不配置则不发任何通知，也不做失败计数，见下文「通知（Bark）」 | 空 |
| `BARK_SERVER` | 自建 Bark 服务器地址（含 `http://` 或 `https://`，末尾斜杠可有可无，可带路径前缀；只写地址，不要拼 key）。`yarn rq` 不使用它 | `https://api.day.app` |
| `BARK_FAIL_THRESHOLD` | 同一类失败连续出现多少次（按运行次数计）才通知一次；需为 >=1 的整数（最多 6 位数字），`1` 表示失败立即通知；其余写法（0、负数、小数、非数字、超长）会警告并回落到默认值，`0` 不表示关闭 | 3 |
| `BARK_NOTIFY_SUCCESS` | 设为 `true` 时，日常增量同步到新活动也发通知（`新增 N 条活动`）。只管日常增量，不控制首次补历史完成的「历史迁移完成」通知，详见下文「通知（Bark）」 | false |

注意：`.env` 的值不要带引号或分号——`docker run --env-file` 不会剥引号、分号会被当成值的一部分（会变成错误密码或 NaN 参数）。

### 使用 Personal API Key 获取数据（可选）
Garmin 推出了 [Connect Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api)：在 Garmin Connect 网页的设置里创建个人 API Key（国区、国际区各自创建；创建时可选 30 天 / 90 天 / 180 天 / 1 年有效期，key 只显示一次）。配置后，**数据来源端**改用 key 获取活动列表和 FIT 文件，不再用账号密码登录来源端：

- 优先级：配置了 key 就用 key；没配置 key 就和以前一样用账号密码登录；配置了但初始化失败（key 无效、已过期、被撤销，或网络、校验调用失败）时，会打印警告并回退到账号密码登录；此时如果来源区没有填写账号密码，会直接报错。
- 方向要对应：国区 → 国际区只需要 `GARMIN_CN_PERSONAL_API_KEY`，国际区 → 国区只需要 `GARMIN_GLOBAL_PERSONAL_API_KEY`。
- Personal API 只读：**目标端的上传仍然使用账号密码登录**，所以目标区的账号密码必须填写；来源区的账号密码只在 key 失效需要回退、或开启 Wellness 时才会用到（建议两个区都填写）。
- Wellness 健康数据：Personal API 不提供 Wellness FIT 文件，开启 Wellness 时来源端仍会用账号密码登录。
- Garmin 文档没有公布调用频率限制，程序对 429 / 5xx 做了有限次的退避重试。key 到期后需要重新创建。
- 这些变量通过 `.env` 读取，本地运行和 Docker 都有效；仓库自带的 GitHub Actions workflow 目前没有透传它们，要在 Actions 里使用，需要自行在 workflow 的 `env:` 里加入对应的 secrets。

### 通知（Bark）
可以通过 [Bark](https://github.com/Finb/Bark) 收到同步失败的通知，以及首次补历史（`GARMIN_AUTO_HISTORY`）完成的通知。不配置 `BARK_KEY` 则不发任何通知，也不做失败计数。

```dotenv
# 最简配置：使用官方 Bark 服务器
BARK_KEY=your_bark_device_key

# 自建 Bark 服务器，失败 1 次就通知，同步到新活动也通知
BARK_KEY=your_bark_device_key
BARK_SERVER=https://bark.example.com
BARK_FAIL_THRESHOLD=1
BARK_NOTIFY_SUCCESS=true
```

- 失败分两类，**分开计数、共用** `BARK_FAIL_THRESHOLD`：
  - 同步中断：登录、拉取活动列表、下载 FIT 文件阶段出错，本轮没跑完，进程以退出码 1 结束。Personal API key 失效时会先回退到账号密码登录，只有无法回退（没填账号密码，或回退登录也失败）才算同步中断。
  - 部分上传失败：**上传阶段的任何错误**（含网络、鉴权失效、限流、5xx）都算在这一类。本轮仍会跑完，退出码仍为 0（Actions 页面是绿色），失败的活动会在下次同步重试，同步游标不推进。目标端宕机或限流时，通知标题也是「部分活动上传失败」（可能是本轮全部都失败了）。
- `BARK_FAIL_THRESHOLD` 默认 3，必须是 >=1 的整数（最多 6 位数字）；其余写法（0、负数、小数、非数字、超长）会在日志里警告并回落到默认值 3。`0` 不表示关闭通知，不想要通知就不要配置 `BARK_KEY`。
- 通知规则：某一类连续失败达到阈值，通知一次；之后继续失败不再重复通知；之后第一次成功，通知一次「已恢复」并把计数清零。没达到阈值就成功了，静默清零。通知没发出去（网络问题等）不算已通知，下次再试。计数以一次运行为单位，不是活动条数（一轮里失败 5 条活动只算 1 次）。
- 恢复通知：标题为 `<方向> <动作>已恢复`（动作为 同步 / 全量同步 / Wellness 同步），正文为 `<类别名>已恢复`；两类同时恢复时合并为一条。
- 「连续」的含义：同步中断的计数，会被任何跑完整轮的运行清零（即使该轮有活动上传失败）；部分上传失败的计数，只会被「跑完整轮且没有上传失败」的运行清零，中间夹着一次同步中断（没跑完）不会清零它。
- 计数按「同步方向 + 类别」分别记录（国区 → 国际区、国际区 → 国区互不影响）：`sync_*` 与 `sync_all_*` 共用一份计数，`sync_wellness_*` 单独一份（只有「同步中断」一类）。计数保存在 `db/garmin.db`，和同步游标一样。
- 如果 `db/garmin.db` 无法读写（只读、损坏等），失败次数记不下来，这时每次失败都会直接通知（不再按次数合并）。
- `BARK_NOTIFY_SUCCESS=true` 时，日常增量同步（`sync_*` / `sync_all_*`）到新活动会发一条通知（`新增 N 条活动`），默认关闭；N 只算本轮增量同步新上传的活动，首次补历史成功完成的那些不计入（由「历史迁移完成」通知单独报告）；补历史有失败的那一轮除外：该轮已上传的条数仍计入 N（同时附带失败条数），且不发「历史迁移完成」。同步有上传失败时，这条通知的正文会附带失败条数（`新增 N 条活动，另有 M 条上传失败`），不受 `BARK_FAIL_THRESHOLD` 限制。
- 首次补历史完成时（开启 `GARMIN_AUTO_HISTORY` 的首次完整迁移）会发一条独立的通知，例如 `Garmin CN -> Garmin Global 历史迁移完成`（国际区 → 国区方向则是 `Garmin Global -> Garmin CN 历史迁移完成`），正文为 `共 X 条：新上传 U，已存在跳过 D；之后每轮增量同步`。
  - 没有单独的开关：只要配置了 `BARK_KEY` 就发，不受 `BARK_NOTIFY_SUCCESS`、`BARK_FAIL_THRESHOLD` 影响，也不计入失败计数。
  - 只在迁移没有失败、同步游标写入成功之后发送；补历史有失败或抛错时不发（失败仍按上面的规则通知）。
  - U / D 只统计最后这次成功完成的那一遍迁移：若前几轮有失败后重试，前几轮已传成功的会算作「已存在」。例如第 1 轮传成 2 条、1 条失败，第 2 轮成功时通知是 `共 3 条：新上传 1，已存在跳过 2`。
  - 游标写入后下一轮不再补历史，所以每个方向正常只发一次；游标没保存下来时（`db/garmin.db` 被删除、`docker run` 没挂载 `/app/db`）每次运行都会重新补历史，也会重新发。
  - 这条通知没发出去只打印日志，不影响同步，也不会补发。手动运行 `migrate_*` 不发这条通知。
- 历史迁移（`migrate_*`）运行失败（抛错中断，退出码 1）时立即通知，不计次数；迁移中单条活动上传失败只记入 `log/` 下的 `_failed.log`，不通知。
- 通知请求会等待发出（最多 5 秒）再退出；通知失败只打印日志，不影响同步结果和退出码。
- GitHub Actions：`BARK_KEY` 等配置在 Secrets 里，`BARK_FAIL_THRESHOLD` / `BARK_NOTIFY_SUCCESS` 建议配置在 Variables（见下文「Github运行方案」）。

#### 自建 Bark / Docker 注意事项
- 验证通知通道：执行 `curl "<BARK_SERVER>/<你的key>/测试/hello"`，能收到推送即通道正常。默认阈值 3 时前两次失败不会推送，日志里会有 `[bark] ... 未达到通知次数`；想快速看到效果，可临时设 `BARK_FAIL_THRESHOLD=1`。
- 用 Docker 时还要在容器内验证网络（宿主机能通不代表容器能通）：`docker-compose run --rm daily-sync wget -qO- "<完整推送URL>"`，URL 即上面 `curl` 用的那个。
- `BARK_SERVER` 只写服务器地址（可带路径前缀），**不要把 key 拼进去**（Bark App 里显示的完整推送 URL 不要整段粘贴）。地址必须以 `http://` 或 `https://` 开头且格式合法，否则会在日志里提示并跳过通知；地址里不要带 `?`、`#`、空格、分号、引号等特殊字符，也不要有中文（`.env` 行尾不要写 `# 注释` 或 `;`）；不合规的地址会被判为格式不正确并跳过。要写最终地址：请求不会跟随重定向，服务端若把 http 重定向到 https，请直接写 `https://`。
- 通知只在发生失败、失败后恢复、首次补历史完成（或开启了 `BARK_NOTIFY_SUCCESS` 且有新活动）时才发；配置写法错误（缺 scheme、带 `#` / `?` / 空格、重定向、证书问题）只会在日志（`docker logs`）里出现 `[bark]` 开头的行，所以配好后建议先用上面的 `curl` 验证通道。
- 容器里的 `localhost` / `127.0.0.1` 指向容器自己；自建 Bark 在宿主机或别的容器时，请用 `host.docker.internal`（Linux 上需要额外配置 `host-gateway`）、compose 服务名或局域网 IP。
- 自签名 HTTPS 证书会被拒绝（没有跳过校验的选项）：内网可以用 `http://`，或换成受信任的证书。
- 失败次数存在 `db/garmin.db`：`docker-compose.yml` 已挂载 `./db`；用 `docker run` 时需要自己挂载 `/app/db`，否则每次运行计数都从 0 开始，阈值大于 1 时永远不会通知。
- 修改 `.env` 后需要重建容器才生效：`docker-compose up -d --build --force-recreate`；`docker start` / `docker restart` 不会重新读取 `.env`。
- 更新代码（`git pull`）后必须重新构建镜像：`docker-compose up -d --build`，否则容器里仍是旧代码，通知不会生效。
- 自建 Bark 部署在内网时，GitHub Actions 的 runner 访问不到它，Actions 里需要公网可达的地址。

#### 不在通知范围内
- Wellness 单个日期或文件的失败（仍只打印日志）。
- 进程被强行终止时：Actions 里 `timeout-minutes: 15` 超时、内存不足被系统杀掉、`docker stop` 等，既不计数也不通知；Actions 里该次运行本身会在页面上显示为失败。
- **`yarn rq`（RunningQuotient 脚本）仍然使用旧逻辑**：它把同一个 `BARK_KEY` 发往官方 `https://api.day.app`，**不使用 `BARK_SERVER`**，也没有失败计数。如果你的 key 属于自建服务器，请不要使用 `yarn rq`，否则失败时 key 会被发到官方服务器。

#### 通知内容与隐私
- 程序不会主动把账号、密码、token、Personal API key 写入通知；但通知正文是原始错误信息（总长截断到 300 字符），其中可能含主机名、IP:端口、相对路径等，这些内容会发送到 `BARK_SERVER`（使用官方 `api.day.app` 时即第三方服务器和 Apple 推送）。
- key 在请求路径里：公网服务器请使用 `https://`；请求不会跟随重定向。
- 设置了 `http_proxy` / `https_proxy` 时，请求会经过代理，key 对代理可见；而且 axios 经 HTTP 代理访问 https 目标时不会建立隧道，key 在到代理这一跳上是明文，所以在有代理的环境下，`https://` 并不等于端到端加密。

### 修改docker-compose.yml 文件

修改 `docker-compose.yml` 中 `services.daily-sync.command` 的值即可决定每次启动执行的功能，默认是国区同步到国际区（`yarn sync_cn`）。普通 `sync_*` 只同步活动数据；`sync_all_*` 是复合同步入口，会先同步活动数据，再在 `GARMIN_SYNC_WELLNESS=true` 时同步 Wellness 健康数据。

历史迁移同理：`migrate_garmin_*` 只迁移活动数据；`migrate_wellness_*` 只迁移 Wellness 健康数据；`migrate_all_*` 会迁移活动数据和 Wellness 健康数据。

同步中国区到国际区（仅活动数据）
```shell
yarn sync_cn
```
同步国际区到中国区（仅活动数据）
```shell
yarn sync_global
```

同步中国区到国际区（活动数据 + Wellness 健康数据）
```shell
yarn sync_all_cn_to_global
```

同步国际区到中国区（活动数据 + Wellness 健康数据）
```shell
yarn sync_all_global_to_cn
```

同步中国区到国际区（仅 Wellness 健康数据，按 `GARMIN_WELLNESS_SYNC_DAYS` 检查最近几天）
```shell
yarn sync_wellness_cn_to_global
```

同步国际区到中国区（仅 Wellness 健康数据，按 `GARMIN_WELLNESS_SYNC_DAYS` 检查最近几天）
```shell
yarn sync_wellness_global_to_cn
```

迁移历史数据：中国区到国际区
```shell
yarn migrate_garmin_cn_to_global
```
迁移历史数据：国际区到中国区
```shell
yarn migrate_garmin_global_to_cn
```
> 迁移命令默认自动翻页直到迁完所有历史数据（重复的活动自动跳过），`GARMIN_MIGRATE_NUM_DEFAULT` 为每页条数，一般无需修改；断点续传时才需要改 `GARMIN_MIGRATE_START_DEFAULT` 起始偏移。调试时可设置 `GARMIN_MIGRATE_AUTO_PAGE=false` 只跑一批（从 START 起 NUM 条），避免每次跑全量。
> 如果 `.env` 里设置了 `SYNC_INTERVAL_MINUTES` / `RESTART_POLICY`，行为见下文「容器内置定时同步」，跑迁移前请先去掉它们（`docker run` 用户还要去掉 `--restart`，它是命令行参数，不在 `.env` 里）。

### 首次同步前自动补历史（可选）
默认需要先手动运行一次 `yarn migrate_garmin_*` 迁移历史，再开启定时同步。设置 `GARMIN_AUTO_HISTORY=true` 可省掉这一步：某个同步方向**还没有同步游标**（通常是第一次同步；`db/garmin.db` 被删除、或 `docker run` 没挂载 /app/db 持久化时，每次运行都算）时，`sync_*` / `sync_all_*` 会先迁移全部历史**活动**，再继续增量同步（Wellness 历史仍需 `migrate_wellness_*` / `migrate_all_*`）。已有游标或开关关闭（默认）时不起作用；想重新补历史，请手动运行 `yarn migrate_garmin_*`（已有的会被比对跳过）。
- 耗时较长：约每条 4–6 秒，几百条要几十分钟，没有短超时，推荐本地 / Docker。**GitHub Actions 自带 workflow 没有透传 `GARMIN_AUTO_HISTORY`，Actions 下默认不生效（往 Secrets 加同名变量也没用，除非自行在 workflow 的 `env:` 里加）；同步步骤还有 15 分钟超时会中断首次补历史，建议仍先手动运行迁移 workflow。** 日志里持续出现 `[迁移进度]` 行（约每分钟一行）就是正常运行，不要 `docker restart`（只会白白重跑一遍比对，更慢）；本地用 cron 时，请先手动跑一次 `yarn sync_*` 到结束再加定时（cron 没有互斥，第二个进程会重复补历史）。
- 补历史完成（迁移没有失败、游标写入成功）时，配置了 `BARK_KEY` 就会发一条独立的「历史迁移完成」通知（不受 `BARK_NOTIFY_SUCCESS` 影响），这些历史条数不会算进同一轮的「新增 N 条活动」（补历史有失败的那一轮除外），详见上文「通知（Bark）」。
- 补历史时忽略 `GARMIN_MIGRATE_START` 和 `GARMIN_MIGRATE_AUTO_PAGE`，日志同样写入 `log/migrate_*`（每次失败重试的补历史都会生成新的日志文件，没有自动清理，长期失败时请定期清理）。
- 失败都不记录游标、下次重来（已成功的比对跳过）：上传失败记入 `log/migrate_*_failed.log`，退出码 0，Bark 为「部分上传失败」，本次跳过增量同步；下载或解压某条活动抛错则中断整轮（退出码 1，Bark 为「同步中断」，报错和 `log/migrate_*_failed.log` 里会写明「第 N 条、活动ID、开始时间」，可能有无原始文件的活动（如手工录入的），可用活动 ID 去 Garmin Connect 查看）。脱身办法：设回 `GARMIN_AUTO_HISTORY=false` 恢复增量同步（以目标端最新活动为基线），再手动运行 `yarn migrate_garmin_*`，把 `GARMIN_MIGRATE_START` 设为 N+1（从 1 起计，1=最新一条，含第 START 条本身）即可从下一条继续；跳过的那一条，以及同一轮 `log/migrate_*_failed.log` 里记录的上传失败条目，都需要手动处理（设回 false 后增量同步以目标端最新活动为基线，更早的失败条目不会被补上）。
- 历史超过 999 条且持续有失败时，每个周期会把更早的活动重新下载上传一遍（靠 409 跳过），遇到限流会放大请求量；迁移循环遇到上传限流（429）不会中止，会继续处理剩余活动，请留意日志并尽快处理失败或把开关设回 false。

### 迁移日志
迁移运行时的完整日志会同时写入 `log/` 目录（容器内为 `/app/log`，compose 已自动挂载到宿主机 `./log`）：

| 文件 | 内容 |
|---|---|
| `log/migrate_cn_to_global_<时间戳>.log` | 国区→国际区 完整日志（登录、进度、汇总） |
| `log/migrate_cn_to_global_<时间戳>_failed.log` | 仅失败的条目明细 |
| `log/migrate_global_to_cn_<时间戳>.log` / `_failed.log` | 反方向同上 |

格式：每行一条，前缀为 ISO 时间，如 `[2026-08-25T09:36:31.502Z] 上传失败: 【西安市 跑步】 ...`。使用 `docker run` 时需手动挂载 `-v "$PWD/log:/app/log"`。

迁移进度每页打一行（页面耗时较长时每 60 秒心跳一行），另输出失败条目与结束汇总——终端、docker logs、CI、日志文件的输出行为完全一致。

迁移历史全量数据：中国区到国际区（活动数据 + Wellness 健康数据）
```shell
yarn migrate_all_cn_to_global
```

迁移历史全量数据：国际区到中国区（活动数据 + Wellness 健康数据）
```shell
yarn migrate_all_global_to_cn
```

迁移历史 Wellness 健康数据：中国区到国际区（按 `GARMIN_WELLNESS_MIGRATE_DAYS` 和 `GARMIN_WELLNESS_MIGRATE_START_DAYS`）
```shell
yarn migrate_wellness_cn_to_global
```

迁移历史 Wellness 健康数据：国际区到中国区（按 `GARMIN_WELLNESS_MIGRATE_DAYS` 和 `GARMIN_WELLNESS_MIGRATE_START_DAYS`）
```shell
yarn migrate_wellness_global_to_cn
```

### 打包运行一次项目
```shell
docker-compose up
```
如果 `.env` 里设置了 `SYNC_INTERVAL_MINUTES` / `RESTART_POLICY`，行为见下文「容器内置定时同步」，只想跑一次请先去掉它们。

### 配置系统定时任务
参照下文中的 `定时任务(Linux Only)`，把命令替换成使用
```shell
docker start daily-sync
```

### 容器内置定时同步（可选）
让容器自己定时重复同步，不用另配系统定时任务。只对 Docker 里的 `yarn sync_*` 生效（含 `sync_all_*`、`sync_wellness_*`；`yarn run sync_cn` 不算），`migrate_*` 等其他命令每次启动只跑一次。
1. 先不开循环，手动跑通一次（会在 `db/garmin.db` 里生成登录会话）。
2. 在 `.env` 里加上（用 `docker run --env-file` 时，值不要带引号或分号）：
```dotenv
SYNC_INTERVAL_MINUTES=15
RESTART_POLICY=unless-stopped
```
3. 执行 `docker-compose up -d --build`。更新代码后必须带 `--build`：旧镜像没有入口脚本，会静默忽略间隔，若同时配了 `unless-stopped` 就会连续重启、连续同步。

- 间隔：不超过 7 位的正整数（分钟）。先立即同步一次，之后每轮结束后等待这么久；不设、留空或 `0` 表示不循环（默认）；命令是 `yarn sync_*` 时其他值会直接报错退出。
- **重启策略警告**：`unless-stopped` 是服务级设置，容器退出后（无论退出码、无论什么命令）都会被 Docker 自动重启，所以只有设置了有效间隔且命令是 `yarn sync_*` 时才使用（不要用 `always`）。没设或设为 `0` 的间隔、命令是 `migrate_*`（跑一次就退出）会被反复拉起，造成连续重复同步 / 重复迁移，并可能触发登录限流；间隔写错则脚本在启动 yarn 前就报错退出，只会反复重启并报错、不会同步。好处是 Docker 服务或主机重启后自动恢复；手动 `docker stop` / `docker-compose stop` 后不会被拉起，需 `docker start daily-sync` 或 `docker-compose up -d`。跑迁移前请先去掉 `.env` 里这两项。
- 失败与负载：某轮退出码非 0 不会让容器退出，下个周期重试；个别活动（或 Wellness）上传失败不会让退出码变非 0，要看该轮输出里的“失败”/`failed` 条目。`sync_wellness_*`（以及开启了 `GARMIN_SYNC_WELLNESS` 的 `sync_all_*`）每轮都会重复检查最近几天的健康数据，间隔宜设更长；登录持续失败（密码错、ECG 验证码、被限流）会每个周期重试登录，间隔不要低于 15 分钟。没有单轮超时：日志只有“第 N 轮开始”而长期没有结束行，说明该轮卡住，执行 `docker restart daily-sync`（开启 `GARMIN_AUTO_HISTORY` 的首轮补历史除外：只要日志还在持续出现 `[迁移进度]` 行就是正常运行，不要重启）。
- 运维：`docker logs -f daily-sync` 应能看到 `[scheduler]` 行（看不到：镜像没重建、命令不是 `yarn sync_*`，或间隔没生效）；改 `.env` 后要 `docker-compose up -d --force-recreate`（`docker restart` 不会重读 `.env`，单纯 `up -d` 也可能检测不到 `env_file` 的变化）；停止用 `docker stop daily-sync` 或 `docker-compose down`。

用 `docker run` 的话：仅当命令是 `yarn sync_*` 且 `.env` 里已有有效间隔时才加 `--restart unless-stopped`（改成 `migrate_*` 前先去掉），也先手动跑通一次（若已有同名容器先 `docker rm daily-sync`；compose 用户 `docker-compose up` 之后同理）。示例：
```shell
docker build -t daily-sync .
docker run -d --name daily-sync --restart unless-stopped --log-opt max-size=10m --env-file .env -v "$PWD/db:/app/db" -v "$PWD/log:/app/log" daily-sync
```
`--name` 是上面 logs / stop 命令的前提；必须挂载 `db`，否则重建后会话和同步游标会丢；改 `.env` 或更新镜像后，先 `docker stop daily-sync && docker rm daily-sync` 再重新 `docker run`。`RESTART_POLICY` 只对 compose 生效。

## Github运行方案
因为项目之前在Github上占用过多资源被封禁，现在已经调整了执行的频率，熟悉代码的话，将代码下载下来，上传到github，通过 github Actions执行
具体参考下方文档或参考视频教程: https://www.bilibili.com/video/BV1v94y1Q7oR/?spm_id_from=333.999.0.0

Github Actions 需要在仓库 `Settings -> Secrets and variables -> Actions` 中配置同名 Secrets。手动运行 Sync workflow 时，可以选择 `sync_*`、`sync_all_*` 或 `sync_wellness_*`；定时运行默认仍执行普通 `sync_*`，只同步活动数据。

```text
GARMIN_USERNAME              # 佳明中国区账号
GARMIN_PASSWORD              # 佳明中国区密码
GARMIN_GLOBAL_USERNAME       # 佳明国际区账号
GARMIN_GLOBAL_PASSWORD       # 佳明国际区密码
GARMIN_MIGRATE_NUM           # 历史活动迁移数量，迁移 workflow 使用
GARMIN_MIGRATE_START         # 历史活动迁移起始位置，迁移 workflow 使用
BARK_KEY                     # 可选，Bark 设备 key，配置后才会发通知
BARK_SERVER                  # 可选，自建 Bark 服务器地址，默认 https://api.day.app
BARK_FAIL_THRESHOLD          # 可选，同一类失败连续多少次才通知一次，默认 3（建议配置在 Variables）
BARK_NOTIFY_SUCCESS          # 可选，true 时日常增量同步到新活动也通知，默认关闭（建议配置在 Variables）
```

`BARK_FAIL_THRESHOLD`（如 3）和 `BARK_NOTIFY_SUCCESS`（true）这类很短的值如果存成 Secrets，Actions 会把日志里所有等于该值的字符串打码（一个 `3` 会让日志里所有的 3 变成 `***`）。所以这两项建议配置在 Variables（`Settings -> Secrets and variables -> Actions -> Variables`），Sync workflow 先读 Variables，没有再读同名 Secrets；其余变量（尤其 `BARK_KEY`）仍然用 Secrets。

通知规则见上文「通知（Bark）」。Sync workflow 末尾名为「保存数据库（Save Garmin Session）」的步骤（提交 `db/garmin.db`）即使同步失败也会保存（用于保存失败计数），手动取消的运行除外；Migrate workflow 只传入 `BARK_KEY` 和 `BARK_SERVER`（迁移失败立即通知，不计次数）。

Wellness 健康数据默认关闭。需要同步步数、睡眠、HRV、压力等健康数据时，再额外配置，并运行 `sync_all_*` 或 `sync_wellness_*` 命令：

```text
GARMIN_SYNC_WELLNESS=true                       # 开启健康数据同步
GARMIN_WELLNESS_SYNC_DAYS=1                     # 日常同步最近几天
GARMIN_WELLNESS_MIGRATE_DAYS=30                 # 历史迁移健康数据天数；0 表示不迁移
GARMIN_WELLNESS_MIGRATE_START_DAYS=0            # 从今天往前跳过多少天开始
```

注意：目标账号需要先人工绑定或连接一台支持健康数据的 Garmin 设备。若日志出现 `419 Wellness device is not active for this user`，请先在目标账号中连接设备并打开 Garmin Connect，让健康数据功能完成初始化。

## 使用前账号准备与配置

【重要重要重要！！！】请先参照 [账号准备](https://dailysync.vyzt.dev/docs/%E8%B4%A6%E5%8F%B7%E5%87%86%E5%A4%87) 进行账号配置，再来使用此工具

## 本地运行方案
首先确保运行此脚本的机器能够访问国际互联网, 如国外VPS、家庭全局科学的环境等， 否则无法正常登录佳明国际区

## 检查网络情况确保正常访问佳明服务

### 测试国际互联网网络连通性
```shell
wget google.com
```
执行后确保相应的数据类似如下再进行下面步骤，否则请检查网络环境（命令行也需要能访问国际互联网, 如果google在浏览器能正常访问，但是命令行无法ping通，google搜索关键词**命令行翻墙**，参考配置一下重试。） 如果用的时Clash，在左侧 General 下，将 TUN Mode 模式开启也可。
```shell
root@home:~# wget google.com

StatusCode        : 200
StatusDescription : OK
Content           : <!doctype html><html itemscope="" itemtype="http://schema.org/WebPage" lang="zh-HK"><head><meta con
                    tent="text/html; charset=UTF-8" http-equiv="Content-Type"><meta content="/images/branding/googleg/1
                    x/...
RawContent        : HTTP/1.1 200 OK
                    Connection: close
                    Conts...
Forms             : {f}
Headers           : {[ https://csp.withgoogle.com/csp/gws/other-hp], [Cache-Control, private, max
                    -age=0], [Content-Type, text/html; charset=UTF-8]...}
Images            : {@{innerHTML=; n value=zh-HK name=hl>; outerText=; tagName=I
                    NPUT; th}...}
Links             : {@{i id=gb_78; class=gbzt;
                     href=https://play.google.com/?hl=zh-TW&amp;tab=w8}...}
ParsedHtml        : mshtml.HTMLDocumentClass
RawContentLength  : 52716
```    
如果是如下显示则代表网络没有配置好，请先按上面说的方法解决再试。
```shell
root@home:~# wget google.com

--2023-07-06 20:26:18--  http://google.com/
Resolving google.com (google.com)... 142.251.42.238
Connecting to google.com (google.com)|142.251.42.238|:80... failed: Connection timed out.
Retrying.
```
### 测试佳明国际区网络连通性
```shell
ping sso.garmin.com
```
```shell
root@home:~# ping sso.garmin.com
PING sso.garmin.com.cdn.cloudflare.net (104.17.113.66) 56(84) bytes of data.
64 bytes from 104.17.113.66 (104.17.113.66): icmp_seq=1 ttl=63 time=1.92 ms
64 bytes from 104.17.113.66 (104.17.113.66): icmp_seq=2 ttl=63 time=1.27 ms
64 bytes from 104.17.113.66 (104.17.113.66): icmp_seq=3 ttl=63 time=2.43 ms

--- sso.garmin.com.cdn.cloudflare.net ping statistics ---

```
### 测试中国区网络连通性
```shell
ping sso.garmin.cn
```
```shell
root@home:~# ping sso.garmin.cn
PING sso.garmin.cn (61.150.74.194) 56(84) bytes of data.
64 bytes from 61.150.74.194: icmp_seq=1 ttl=63 time=1.69 ms
64 bytes from 61.150.74.194: icmp_seq=2 ttl=63 time=2.77 ms
64 bytes from 61.150.74.194: icmp_seq=3 ttl=63 time=7.12 ms

--- sso.garmin.cn ping statistics ---

```


### 安装 `NodeJS`
环境需求Node版本`18`及以上，推荐最新的LTS版本。
下载地址 [https://nodejs.org/en/](https://nodejs.org/en/)
### 开启 `yarn` 

`NodeJS` 安装完毕后，新打开一个管理员命令行窗口， 输入命令执行

```shell
corepack enable
```

### 安装依赖
在`README.md`同级目录打开命令行，执行

Windows在文件管理器中打开脚本所在的目录，在地址栏输入 `cmd` 然后回车，即可打开命令行，这个步骤不需要管理员权限

```shell
yarn
```
### 填入账号密码
推荐复制并打开 `.env`，按上方“修改配置文件”中的注释填入佳明账号、迁移配置以及可选的 Wellness 健康数据配置（或者也可以在 `src/constant.ts` 中配置默认值）：

```dotenv
# 佳明国区账号密码
GARMIN_USERNAME=example@example.com
GARMIN_PASSWORD=password
# 佳明国际区账号密码
GARMIN_GLOBAL_USERNAME=example@example.com
GARMIN_GLOBAL_PASSWORD=password

# 佳明迁移配置
GARMIN_MIGRATE_NUM=100
GARMIN_MIGRATE_START=0
GARMIN_MIGRATE_AUTO_PAGE=true
```


### 运行脚本
注意： 如果执行不能成功，请尝试将梯子更换为美国IP，多更换几个ip试试

同步中国区到国际区
```shell
yarn sync_cn
```
同步国际区到中国区
```shell
yarn sync_global
```
同步中国区到国际区（活动数据 + Wellness 健康数据）
```shell
yarn sync_all_cn_to_global
```
同步国际区到中国区（活动数据 + Wellness 健康数据）
```shell
yarn sync_all_global_to_cn
```
同步中国区到国际区（仅 Wellness 健康数据）
```shell
yarn sync_wellness_cn_to_global
```
同步国际区到中国区（仅 Wellness 健康数据）
```shell
yarn sync_wellness_global_to_cn
```
迁移历史数据：中国区到国际区
```shell
yarn migrate_garmin_cn_to_global
```
迁移历史数据：国际区到中国区
```shell
yarn migrate_garmin_global_to_cn
```
迁移历史全量数据：中国区到国际区（活动数据 + Wellness 健康数据）
```shell
yarn migrate_all_cn_to_global
```
迁移历史全量数据：国际区到中国区（活动数据 + Wellness 健康数据）
```shell
yarn migrate_all_global_to_cn
```
迁移历史 Wellness 健康数据：中国区到国际区
```shell
yarn migrate_wellness_cn_to_global
```
迁移历史 Wellness 健康数据：国际区到中国区
```shell
yarn migrate_wellness_global_to_cn
```

#### 常见问题

如果上面ping都正常，却仍然不能正常运行，请尝试将梯子更换为美国IP

## 定时任务(Linux Only)
上面手动执行名称成功迁移后，可以添加定时任务来自动执行

`crontab -e` 打开定时任务编辑，按需添加： 

### 每3小时检查并同步国际区到中国区【可选】,注意PATH和SHELL两行也要写上
```cron
PATH=$PATH:/usr/local/bin:/usr/bin
SHELL=/bin/bash
0 */3 * * * cd /root/code/dailysync/ && yarn --cwd /root/code/dailysync/ sync_global >> /var/log/dailysync.log 2>&1
```
### 每3小时检查并同步中国区到国际区【可选】,注意PATH和SHELL两行也要写上
```cron
PATH=$PATH:/usr/local/bin:/usr/bin
SHELL=/bin/bash
0 */3 * * * cd /root/code/dailysync/ && yarn --cwd /root/code/dailysync/ sync_cn >> /var/log/dailysync.log 2>&1
```
其中 `/root/code/dailysync/`为脚本在机器上的目录地址，更换为您机器上的目录即可

![](./assets/crontab-e.png)

### 运行日志查看

```shell
tail -100f /var/log/dailysync.log
```

迁移命令（`migrate_*`）还会自动把日志写到项目目录 `log/` 下：`migrate_<方向>_<时间戳>.log` 为完整日志，`migrate_<方向>_<时间戳>_failed.log` 为失败明细（每行 `[ISO时间] 内容` 格式），参见上文「迁移日志」小节。

### 修改定时任务执行频率
当前为 `*/10 * * * *` 每 10 分钟执行一次

您可以按需修改， 参考网址 [https://crontab.guru/examples.html](https://crontab.guru/examples.html)

列举几个常用的：

每小时执行一次： `0 * * * *`

每6小时执行一次： `0 */6 * * *`

每12小时执行一次： `0 */12 * * *`


------------


**自动 安全 省心**

**如果看不到此文档的图片，请移步 [知乎链接](https://zhuanlan.zhihu.com/p/543799435)**

此工具实现了佳明运动活动数据（生理数据如睡眠，身体电量，**步数**
等除外）的一次性迁移与日常运动数据同步，实现同步运动数据到到Strava [Strava全球热图](https://www.strava.com/heatmap) 。 额外还实现了RQ数据采集记录跑力的长期趋势及自动签到。

## 功能

### 迁移数据

- 支持佳明账号中已有的运动数据从中国区一次性迁移到国际区。对应 `Action`: `Migrate Garmin CN to Garmin Global`
- 支持佳明账号中已有的运动数据从国际区一次性迁移到中国区。对应 `Action`: `Migrate Garmin Global to Garmin CN`

### 同步数据

- 约每20分钟左右检查当前中国区账号中是否有新的运动数据，如有则自动下载上传到国际区，并同步到Strava。 对应 `Action`: `Sync Garmin CN to Garmin Global`
- 如果您常用的是国际区，想要在国内运动软件（悦跑圈/咕咚/keep/郁金香等等）同步运动数据及微信运动中显示 【Garmin手表 骑行xx分钟】（[微信运动效果](./assets/wx_sport.jpg)）
  此工具可以实现自动反向同步中国区。 对应 `Action`: `Sync Garmin Global to Garmin CN`
  - 微信步数同步：
    - `iOS`: 佳明爱运动小程序绑定后，国际区->中国区同步仅能同步活动数据。出去运动不带手机的话，步数会记录在手表中，活动同步后，`Connect`会将步数上传到`健康` App 中，微信与健康应用链接，即可在微信运动中看到步数。
    - `Android`: 暂无可行方法。
- 如无特殊需求，强烈建议不要将两个同步脚本同时打开，按需开启一个即可！ 

## 说明

#### 免责声明：

本工具仅限用于学习和研究使用，不得用于商业或者非法用途。如有任何问题可联系本人删除。

#### 账号安全：

账号及密码保存在自己的 `github secrets` 中，不会泄露，运行代码均 **开放源码**，欢迎提交`PR`。

#### 进群讨论

为方便讨论，请加我绿色软件：nononopass （下面扫码）我拉你进群。`nononopass`  我拉你进群。
![二维码扫码](./assets/wechat_qr.png)
