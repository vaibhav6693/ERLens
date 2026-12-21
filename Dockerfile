FROM node:24-bookworm-slim
WORKDIR /app
ENV PORT=8080 PUBLIC_DEMO=1 NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY requirements.txt diagram.py ./
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv tesseract-ocr-eng tesseract-ocr libglib2.0-0 libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/* && python3 -m venv /venv && /venv/bin/pip install --no-cache-dir -r requirements.txt
ENV PYTHON=/venv/bin/python OMP_THREAD_LIMIT=1 OPENBLAS_NUM_THREADS=1
COPY --chown=node:node *.js *.jsx *.css ./
RUN chown node:node /app
USER node
EXPOSE 8080
CMD ["node","server.js"]
