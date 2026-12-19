# Contexte de build : project/backend.
#   docker build -t area-backend project/backend
#   docker run --rm -p 3000:3000 area-backend
#   docker build --target migrate -t area-migrate project/backend   (migrations)
# Aucun secret n'est copié dans l'image : la configuration (PORT…) est passée par variables d'environnement au lancement du conteneur.

# Étape 1 : compilation TypeScript, avec les dépendances de développement.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY db/schema.ts ./db/schema.ts
COPY src ./src
RUN npm run build

# Étape « migrate » : applique les migrations Drizzle de db/migrations, puis
# s'arrête (service migrate de docker-compose.yml, DATABASE_URL fourni au
# lancement). drizzle-kit est une dépendance de développement : il n'entre pas
# dans l'image du serveur, construite par l'étape suivante.
FROM build AS migrate
COPY drizzle.config.ts ./
COPY db ./db
USER node
CMD ["./node_modules/.bin/drizzle-kit", "migrate"]

# Étape 2 : exécution, avec les seules dépendances de production et le code compilé (ni TypeScript, ni outils de test, ni sources).
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# Utilisateur non-root fourni par l'image officielle ; les fichiers copiés  appartiennent à root, le processus ne peut donc pas modifier son code.
USER node
EXPOSE 3000
CMD ["node", "dist/src/main.js"]
