# BailleurNet, le front : le serveur de rendu (Angular 22), en deux étapes.
#   docker build -t bailleurnet-front:latest .
# C'est l'image qu'attend le docker-compose.prod.yml du back (service « front », avec API_URL_INTERNE=http://web).

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=4000
# Le serveur produit par le build se suffit : pas de node_modules dans l'image.
COPY --from=build --chown=node:node /app/dist/bailleurnet ./dist/bailleurnet
USER node
EXPOSE 4000
# robots.txt est servi par le serveur lui-même, sans appel à l'API.
HEALTHCHECK CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/robots.txt" || exit 1
CMD ["node", "dist/bailleurnet/server/server.mjs"]
