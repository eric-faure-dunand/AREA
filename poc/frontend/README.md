# PoC front-end (#11)

Code exploratoire du client web. La même petite application est écrite avec les quatre candidats de [FRONTEND.md](../../doc/selection/technologies/FRONTEND.md), puis les deux formes de builder sont prototypées avec les deux candidats les mieux placés. Les résultats sont dans [FRONTEND_POC.md](../../doc/selection/technologies/FRONTEND_POC.md).

## Contenu

| Dossier | Rôle |
|---|---|
| `shared/` | Ce qui est commun aux candidats : contrat OpenAPI d'exemple et types générés, catalogue `about.json`, API factice sans dépendance, traductions, styles, configuration nginx (CSP stricte), image Docker, modèle de workflow du builder |
| `react/`, `vue/`, `svelte/`, `angular/` | Un candidat chacun : page d'inscription (2 langues, appel typé) et liste des services lue depuis le catalogue, avec 4 tests unitaires (3 de plus pour le builder en React et Vue) |
| `react/src/builder/`, `vue/src/builder/` | Prototypes du builder : liste d'étapes (`#/liste`, W8) et canvas (`#/canvas`, W7) |
| `e2e/` | Tests fonctionnels Playwright, identiques pour tous les candidats servis par Docker |
| `measure.mjs` | Audit des dépendances, nombre de paquets et taille du build (W6) |

## Lancer

Prérequis : Node.js 22 et Docker Compose.

```bash
# Dépendances
for d in shared react vue svelte angular e2e; do (cd "$d" && npm ci); done

# Tests unitaires (modèle du builder, puis chaque candidat)
(cd shared && npm test)
for d in react vue svelte angular; do (cd "$d" && npm test); done

# Les quatre candidats derrière nginx, avec l'API factice
docker compose up -d --build
#   React   http://localhost:8081   Vue      http://localhost:8082
#   Svelte  http://localhost:8083   Angular  http://localhost:8084

# Tests fonctionnels (CSP, axe, langues, clavier, API, catalogue, XSS, builder)
(cd e2e && npx playwright install chromium && npm test)

# Mesures W6
node measure.mjs

docker compose down
```

Pour développer un candidat sans Docker : `npm run mock-api` dans `shared/`, puis `npm run dev` (ou `npm start` pour Angular) dans le dossier du candidat.
