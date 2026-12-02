# Playwright's Chromium is preinstalled in this image; package.json pins the same playwright version (1.63.0).
FROM apify/actor-node-playwright-chrome:22-1.63.0

COPY --chown=myuser:myuser package*.json ./
RUN npm --quiet set progress=false \
    && npm install --omit=dev \
    && echo "Installed NPM packages:" \
    && (npm list --omit=dev --depth=0 || true) \
    && echo "Node.js version:" && node --version \
    && echo "NPM version:" && npm --version \
    && rm -r ~/.npm

COPY --chown=myuser:myuser . ./

CMD sh -c 'exec node --max-old-space-size=$(( ${ACTOR_MEMORY_MBYTES:-2048} * 3 / 10 )) src/main.js'
