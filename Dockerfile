FROM node:26.13.1-alpine3.23

WORKDIR /home/node

COPY package*.json ./

RUN npm ci

#copie le reste de notre app dans notre container
COPY ./ ./

RUN npm run build


ENV PORT=9000

EXPOSE 9000

#RUN notre app
CMD ["npm","start"]
