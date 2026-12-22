# A static web server that carries the app. It decides nothing: the browser takes
# the app's bytes only if they hash to the label in the link.
# The base image is pinned by digest. `site/` is assembled and hash-checked by
# .github/workflows/image.yml before this build runs.
FROM nginxinc/nginx-unprivileged:1.27-alpine@sha256:65e3e85dbaed8ba248841d9d58a899b6197106c23cb0ff1a132b7bfe0547e4c0
USER root
RUN grep -q 'mjs' /etc/nginx/mime.types || sed -i 's|application/javascript[[:space:]]*js;|application/javascript js mjs;|' /etc/nginx/mime.types
COPY site/ /usr/share/nginx/html/
USER 101
EXPOSE 8080
