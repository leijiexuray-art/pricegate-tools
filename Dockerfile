FROM node:22-alpine
WORKDIR /app
COPY package.json mcp-stdio.mjs ./
COPY src ./src
ENTRYPOINT ["node", "mcp-stdio.mjs"]
