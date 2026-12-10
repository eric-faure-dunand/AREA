# Client mobile AREA

Application Android en React Native (Expo SDK 57) et TypeScript. Choix justifié dans [FRONTEND_SELECTION.md](../../doc/selection/technologies/FRONTEND_SELECTION.md#7-client-mobile).

## Prérequis

Node.js 20.19 ou plus récent, et npm.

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
src/screens/        écrans (ARCH-20)
```

Les dossiers `components/`, `hooks/`, `api/`, `i18n/` et `styles/` sont ajoutés avec les écrans qui en ont besoin.
