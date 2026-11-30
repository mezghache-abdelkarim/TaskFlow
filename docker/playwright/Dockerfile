FROM mcr.microsoft.com/playwright:v1.61.1-noble
WORKDIR /app
COPY tests/package*.json ./
RUN npm ci
COPY tests/ .
CMD ["npx", "playwright", "test"]
