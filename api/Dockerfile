FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json .
RUN npm install --legacy-peer-deps

FROM deps AS build
COPY tsconfig*.json .
COPY nest-cli.json .
COPY src ./src
RUN npx nest build

FROM base AS prod
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json .
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]


