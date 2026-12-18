# Client mobile AREA

Application Android en React Native (Expo SDK 57) et TypeScript. Choix justifié dans [FRONTEND_SELECTION.md](../../doc/selection/technologies/FRONTEND_SELECTION.md#7-client-mobile).

## Prérequis

Node.js 22.13 ou plus récent, et npm.

## Commandes

```bash
npm install
npm run lint          # ESLint, aucun avertissement toléré
npm run format:check  # Prettier, réglages par défaut
npm run typecheck     # TypeScript en mode strict
npm test              # Jest + React Native Testing Library
npm start             # serveur de développement Expo
npm run api:generate  # régénère src/api/schema.d.ts depuis l'OpenAPI du serveur
npm run api:check     # vérifie que les types commités suivent l'OpenAPI
```

Les règles appliquées par le linter sont décrites dans [CODING_STANDARDS.md](../../doc/quality/CODING_STANDARDS.md) (section 7) ; chaque règle de [eslint.config.mjs](eslint.config.mjs) cite son identifiant.

## Structure

```
index.ts            point d'entrée
src/app.tsx         composant racine
src/api/            client du serveur (apiClient.ts), erreurs communes, types générés
src/components/     composants, dont la navigation (rootNavigator.tsx)
src/hooks/          hooks, dont l'état de session (useSession.tsx)
src/i18n/           textes de l'interface (strings.ts)
src/screens/        écrans (ARCH-20)
```

Le dossier `styles/` est ajouté avec les écrans qui en ont besoin.

## Navigation

Les écrans sont séparés en deux groupes selon l'état de session :

- non connecté : `HomeScreen` et `ServerSettingsScreen` (adresse du serveur) ;
- connecté : `WorkflowListScreen` (écran protégé).

Les écrans protégés ne sont déclarés que pour un utilisateur connecté : sans session, aucune navigation ne peut les ouvrir. La session est pour l'instant simulée en mémoire ; la vraie connexion arrive avec M7.

## Client du serveur

Les appels au serveur passent uniquement par le client de `src/api/apiClient.ts` (ARCH-21). Il est typé par `src/api/schema.d.ts`, généré depuis [l'OpenAPI du serveur](../backend/openapi.yaml) : ce fichier n'est jamais modifié à la main (ARCH-31).

Quand l'OpenAPI du serveur change :

1. lancer `npm run api:generate` ;
2. corriger les erreurs signalées par `npm run typecheck` ;
3. commiter `src/api/schema.d.ts` avec le reste. La CI refuse une PR dont les types ne suivent pas l'OpenAPI (`npm run api:check`).

Chaque appel renvoie `{ ok: true, data }` ou un échec `{ ok: false, kind, code, details }`, sans exception. `kind` vaut `unreachable` (serveur injoignable), `timeout` (pas de réponse en 10 s), `unauthorized` (401), `client` (autre 4xx) ou `server` (5xx) ; `code` est le code stable renvoyé par le serveur.
