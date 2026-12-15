# Contexte de build : project/backend.
#   docker build -t area-backend project/backend
#   docker run --rm -p 3000:3000 area-backend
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
