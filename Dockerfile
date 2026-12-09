FROM node:18-alpine3.19
WORKDIR /app
RUN corepack enable && ln -sf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime
COPY package.json yarn.lock* tsconfig.json ./
RUN yarn --frozen-lockfile
COPY src ./src
COPY docker-entrypoint.sh ./docker-entrypoint.sh
# 去掉可能存在的 CRLF（Windows 下 core.autocrlf 克隆仓库会带上），否则脚本的 shebang 失效，容器连默认的单次运行都起不来
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && chmod +x /app/docker-entrypoint.sh
VOLUME /app/db
VOLUME /app/log
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["yarn", "sync_cn"]
