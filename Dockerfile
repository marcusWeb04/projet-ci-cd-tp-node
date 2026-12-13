# Dev
FROM node:26.13.1-alpine3.23 as development

WORKDIR /home/node

COPY --chown=node:node package*.json ./
COPY --chown=node:node apps/api/package.json apps/api/
COPY --chown=node:node packages/framework/package.json packages/framework/
RUN npm install

COPY --chown=node:node . .

USER node

EXPOSE 8000

CMD ["npm", "run", "dev"]


# Build
FROM node:26.13.1-alpine3.23 AS build

WORKDIR /home/node

COPY --chown=node:node package*.json ./
RUN npm ci

COPY --chown=node:node . .
RUN npm run build


# Prod
FROM node:26.13.1-alpine3.23 AS production

ENV NODE_ENV=production

WORKDIR /home/node

COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev

COPY --chown=node:node --from=build /home/node/dist ./dist
COPY --chown=node:node package.json ./

USER node

EXPOSE 8000

CMD ["node", "dist/server.js"]
