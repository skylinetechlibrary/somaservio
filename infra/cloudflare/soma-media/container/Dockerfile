# soma-ffmpeg — media processing container for SOMA KONNECT.
# Stateless: media lives only in a per-job temp dir and is deleted after each request.
FROM node:20-bookworm-slim

# Stable FFmpeg + FFprobe from Debian bookworm, nothing else.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg ca-certificates tini \
 && rm -rf /var/lib/apt/lists/* \
 && ffmpeg -version | head -n1 && ffprobe -version | head -n1

ENV NODE_ENV=production \
    PORT=8080 \
    WORK_DIR=/tmp/soma-work

WORKDIR /app
COPY server.mjs engine.mjs r2.mjs ./

# Non-root runtime user with its own temp work directory.
RUN groupadd --system soma && useradd --system --gid soma --home /app soma \
 && mkdir -p /tmp/soma-work && chown -R soma:soma /tmp/soma-work /app
USER soma

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.mjs"]
