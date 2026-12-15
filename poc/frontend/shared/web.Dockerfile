# Image commune aux quatre candidats : build Node.js puis service statique par nginx.
# Contexte de build : poc/frontend (pour accéder à shared/).
#   APP  : dossier du candidat (react, vue, svelte, angular)
#   DIST : dossier produit par le build, relatif au candidat
FROM node:22-alpine AS build
ARG APP
WORKDIR /poc
COPY shared ./shared
COPY ${APP}/package.json ${APP}/package-lock.json ./${APP}/
RUN cd ${APP} && npm ci
COPY ${APP} ./${APP}
RUN cd ${APP} && npm run build

FROM nginx:1.29-alpine
ARG APP
ARG DIST
COPY shared/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /poc/${APP}/${DIST} /usr/share/nginx/html
