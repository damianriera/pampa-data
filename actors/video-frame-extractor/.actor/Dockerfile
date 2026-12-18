FROM apify/actor-node:22

# FFmpeg (with libwebp and drawtext) and a font for the time codes on contact sheets.
RUN apk add --no-cache ffmpeg font-dejavu && ffmpeg -hide_banner -version | head -1

COPY package*.json ./
RUN npm --quiet set progress=false \
    && npm install --omit=dev \
    && echo "Installed NPM packages:" \
    && (npm list --omit=dev --all || true) \
    && echo "Node.js version:" && node --version \
    && echo "NPM version:" && npm --version \
    && rm -r ~/.npm

COPY . ./

# FFmpeg runs as separate processes, so the JavaScript heap only needs a small share of the run memory.
CMD sh -c 'exec node --max-old-space-size=$(( ${ACTOR_MEMORY_MBYTES:-1024} * 3 / 10 )) src/main.js'
