FROM node:22-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json package-lock.json ./
RUN chown node:node /app
USER node
RUN npm ci --no-fund --no-audit
COPY --chown=node:node config ./config
COPY --chown=node:node src ./src
COPY --chown=node:node tsconfig.json ./
ENV NODE_ENV=production
RUN mkdir -p public/uploads && npm run build
EXPOSE 1337
CMD ["npm", "start"]
