FROM cgr.dev/chainguard/nginx@sha256:d8dad4040dd0aa11bacb71b8858b459250cc0fae527679302e28e5704a103c7c

COPY --chown=65532:65532 nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=65532:65532 index.html styles.css game.js /usr/share/nginx/html/

USER 65532:65532

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["/usr/sbin/nginx", "-t", "-c", "/etc/nginx/nginx.conf"]
