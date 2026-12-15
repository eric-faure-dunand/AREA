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
```

Les règles appliquées par le linter sont décrites dans [CODING_STANDARDS.md](../../doc/quality/CODING_STANDARDS.md) (section 7) ; chaque règle de [eslint.config.mjs](eslint.config.mjs) cite son identifiant.

## Structure

```
index.ts            point d'entrée
src/app.tsx         composant racine
src/api/            appels au serveur (test de connexion) et format des adresses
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
