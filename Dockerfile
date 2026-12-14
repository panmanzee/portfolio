# Astro build stage, then the same hardened nginx runtime as v1.
FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
LABEL org.opencontainers.image.source="https://github.com/panmanzee/portfolio" \
      org.opencontainers.image.description="Pan's portfolio: Astro static site on nginx-unprivileged" \
      org.opencontainers.image.licenses="MIT"
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx.conf security.conf /etc/nginx/
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1:8080/healthz || exit 1
