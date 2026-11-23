FROM node:26

WORKDIR /app

COPY package*.json ./

RUN npm install

#copie le reste de notre app dans notre container
COPY ./ ./

ENV PORT=9000

EXPOSE 9000

#RUN notre app
CMD ["npm","start"]
