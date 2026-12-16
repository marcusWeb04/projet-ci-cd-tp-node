# Dev
FROM node:26.13.1-alpine3.23 AS development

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

# Les package.json des workspaces doivent être présents avant "npm ci"
# pour que npm crée les liens (node_modules/@ohrapif/framework, etc.)
COPY --chown=node:node package*.json ./
COPY --chown=node:node apps/api/package.json apps/api/
COPY --chown=node:node packages/framework/package.json packages/framework/
RUN npm ci

COPY --chown=node:node . .
RUN npm run build


# Prod
FROM node:26.13.1-alpine3.23 AS production

ENV NODE_ENV=production
WORKDIR /home/node

# On reprend le workspace déjà installé et construit (liens et dist compris)
COPY --chown=node:node --from=build /home/node ./

USER node

EXPOSE 8000

CMD ["npm", "start"]