FROM node:22-bookworm-slim AS workspace
WORKDIR /workspace
COPY package*.json ./
COPY apps/school/package.json apps/school/package.json
COPY apps/platform-admin/package.json apps/platform-admin/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/api-client/package.json packages/api-client/package.json
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY apps ./apps
COPY packages ./packages

FROM workspace AS build
ARG APP
ENV CI=1
RUN npm run build --workspace "@minha-escolinha/${APP}" \
    && mkdir /web \
    && cp -a "apps/${APP}/dist/." /web/

FROM nginx:alpine
ARG APP
COPY docker/admin-core-api.conf docker/school-core-access.conf /tmp/
RUN mkdir -p /etc/nginx/core-api \
    && if [ "$APP" = "platform-admin" ]; then mv /tmp/admin-core-api.conf /etc/nginx/core-api/; else mv /tmp/school-core-access.conf /etc/nginx/core-api/; fi
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/ /usr/share/nginx/html/
