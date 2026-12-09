FROM nginxinc/nginx-unprivileged:alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
LABEL org.opencontainers.image.source="https://github.com/panmanzee/portfolio" \
      org.opencontainers.image.description="Pan's portfolio: static site on nginx-unprivileged" \
      org.opencontainers.image.licenses="MIT"
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx.conf security.conf /etc/nginx/
COPY site/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1:8080/healthz || exit 1
