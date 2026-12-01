FROM apify/actor-node:22

COPY package*.json ./
# Only the best_int language models are used, so the larger 4.0.0 copies are removed (about 200 MB).
RUN npm --quiet set progress=false \
    && npm install --omit=dev \
    && find node_modules/@tesseract.js-data -mindepth 2 -maxdepth 2 -type d -name 4.0.0 -exec rm -rf {} + \
    && echo "Node.js version:" && node --version \
    && echo "NPM version:" && npm --version \
    && rm -r ~/.npm

COPY . ./

# Keep the JavaScript heap at about 60% of the run memory; the OCR engine (WebAssembly) uses memory outside the heap.
CMD sh -c 'exec node --max-old-space-size=$(( ${ACTOR_MEMORY_MBYTES:-1024} * 6 / 10 )) src/main.js'
