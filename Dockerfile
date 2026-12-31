# BailleurNet, le front : le serveur de rendu (Angular 22), en deux étapes.
#   docker build -t bailleurnet-front:latest .
# C'est l'image qu'attend le docker-compose.prod.yml du back (service « front », avec API_URL_INTERNE=http://web).

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Facultatif : les adresses publiques d'un autre hébergement que bailleurnet.com, par exemple
#   docker build --build-arg BN_API_URL=https://bailleurnet-api.yvaltt.com/api/v1 --build-arg BN_SITE_URL=https://bailleurnet.yvaltt.com .
# Elles remplacent les « define » de la configuration production d'angular.json, et leur nom d'hôte est ajouté à
# allowedHosts. Sans elles, le build reste celui d'angular.json.
ARG BN_API_URL=
ARG BN_SITE_URL=
RUN if [ -n "$BN_API_URL$BN_SITE_URL" ]; then node -e ' \
      const fs = require("fs"); \
      const conf = JSON.parse(fs.readFileSync("angular.json", "utf8")); \
      const build = conf.projects.bailleurnet.architect.build; \
      const define = build.configurations.production.define; \
      const hosts = build.options.security?.allowedHosts; \
      for (const name of ["BN_API_URL", "BN_SITE_URL"]) { \
        const value = process.env[name]; \
        if (!value) continue; \
        define[name] = JSON.stringify(value).replace(/^"|"$/g, "\x27"); \
        if (name === "BN_SITE_URL" && hosts && !hosts.includes(new URL(value).hostname)) hosts.push(new URL(value).hostname); \
      } \
      fs.writeFileSync("angular.json", JSON.stringify(conf, null, 2)); \
      console.log("adresses du build :", define.BN_API_URL, define.BN_SITE_URL); \
    '; fi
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
