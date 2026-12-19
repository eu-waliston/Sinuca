FROM node:22-alpine

ENV NODE_ENV=production PORT=3000
WORKDIR /app

COPY --chown=node:node . .
RUN mkdir -p /app/data && chown -R node:node /app

USER node
VOLUME ["/app/data"]
EXPOSE 3000

CMD ["npm", "start"]
