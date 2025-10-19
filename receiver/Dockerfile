FROM node:20-alpine
WORKDIR /app
COPY package.json .
RUN npm install --legacy-peer-deps
COPY index.js .
EXPOSE 4000
CMD ["node", "index.js"]


