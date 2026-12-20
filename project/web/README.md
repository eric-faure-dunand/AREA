# Client web AREA

Client web en React + Vite + TypeScript ([ADR-004](../../doc/architecture/decisions/ADR-004-clients-web-et-mobile.md)). Il ne contient aucune logique métier : il appelle l'API du serveur par un client généré depuis la description OpenAPI.

## Prérequis

Node.js 22 et npm. Docker pour le conteneur.

## Commandes

Depuis `project/web` :

| Commande                   | Rôle                                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm ci`                   | Installer les dépendances                                                                                       |
| `npm run mock`             | Lancer le serveur factice sur le port 4010, généré depuis `mock/openapi.yaml`                                   |
| `npm run dev`              | Lancer le client sur http://localhost:5173 ; `/api` et `/about.json` sont relayés vers le serveur factice       |
| `npm run lint`             | ESLint, selon [CODING_STANDARDS.md](../../doc/quality/CODING_STANDARDS.md) ; aucun avertissement accepté        |
| `npm run format:check`     | Vérifier le formatage Prettier (`npm run format` pour corriger)                                                 |
| `npm run typecheck`        | Vérifier les types de tout le projet                                                                            |
| `npm test`                 | Tests unitaires (Vitest + Testing Library)                                                                      |
| `npm run test:e2e`         | Tests fonctionnels Playwright avec axe ; lancent eux-mêmes le serveur factice et le client                      |
| `npm run build`            | Construire le site statique dans `dist/`                                                                        |
| `npm run api:generate`     | Régénérer `src/api/schema.d.ts` depuis le contrat                                                               |
| `sh test/testContainer.sh` | Construire l'image et vérifier le conteneur (CSP, routes, relais de `/api`, utilisateur non-root, arrêt propre) |

Avant les tests fonctionnels, installer le navigateur une fois : `npx playwright install chromium`.

## Contrat de l'API

Le serveur ne publie pas encore sa description OpenAPI. `mock/openapi.yaml` reprend les routes de compte de [WEB_API_NEEDS.md](../../doc/Frontend/WEB_API_NEEDS.md) et sert à générer les types et le serveur factice. Quand l'OpenAPI du serveur existe :

1. remplacer la source dans le script `api:generate` par le fichier du serveur ;
2. lancer `npm run api:generate` ;
3. corriger les erreurs de compilation signalées par `npm run typecheck`.

`src/api/schema.d.ts` est généré : il n'est jamais modifié à la main (ARCH-31).

## Conteneur

```bash
docker build -t area-web .
docker run -p 8080:8080 -e API_UPSTREAM=http://server:3000 area-web
```

nginx sert le build sur le port 8080, sans droits root, avec une CSP stricte, et relaie `/api/` et `/about.json` vers `API_UPSTREAM` (par défaut `http://server:3000`). Le nom est résolu par le DNS de Docker au moment de la requête : le conteneur démarre même si le serveur n'est pas encore lancé. L'entrée dans le Docker Compose du projet sera ajoutée avec le socle Compose (D2, [#114](https://github.com/eric-faure-dunand/AREA/issues/114)).

Le journal d’accès nginx écrit en JSON sur la sortie standard. Il contient
la méthode, le chemin demandé sans les paramètres, le statut et la durée
en secondes. Une navigation vers `/confirm?token=…` reste identifiée comme
`/confirm` même lorsque nginx sert `index.html`. Le format exclut les
en-têtes de requête, dont `Referer` et `User-Agent`. Le test Docker injecte
un marqueur fictif dans ces deux en-têtes et dans le paramètre de l’URL.

Ce format s’applique au journal d’accès du conteneur. Un test local avec
un amont indisponible (HTTP 502) a confirmé que le journal d’erreurs nginx
peut encore inclure l’URI d’origine et ses paramètres. Les nouveaux liens
utilisent `/confirm#token=…`. Le test Docker provoque un `500` sur ce lien
et vérifie que le diagnostic d’erreur subsiste sans le marqueur. Le client
retire le fragment de l’adresse après lecture et envoie le jeton dans le
corps du POST. La journalisation au proxy HTTPS externe, notamment celle
des corps HTTP, reste à vérifier sur l’environnement déployé.

## Organisation du code

| Dossier           | Contenu                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `src/api/`        | Seul point d'accès au réseau : client généré, résultat typé des appels, prolongation de session |
| `src/components/` | Composants d'affichage accessibles, sans appel réseau                                           |
| `src/hooks/`      | Session, envoi des formulaires, titre de la page, fournisseurs                                  |
| `src/i18n/`       | Traductions français et anglais, messages des codes d'erreur                                    |
| `src/pages/`      | Pages de l'application                                                                          |
| `src/styles/`     | Palette et styles de base                                                                       |
| `e2e/`            | Tests fonctionnels et d'accessibilité                                                           |
| `mock/`           | Contrat utilisé tant que le serveur ne publie pas le sien                                       |

Les textes affichés passent tous par les fichiers de traduction ; la langue par défaut est celle du navigateur, sinon l'anglais, et le choix est conservé.

## Palette et contrastes (L5)

Ratios calculés selon la formule de WCAG 2.x, sur fond blanc `#ffffff`.

| Usage                                      | Couleur   | Ratio   | Seuil AA |
| ------------------------------------------ | --------- | ------- | -------- |
| Texte                                      | `#1a1a1a` | 17,40:1 | 4,5:1    |
| Texte secondaire                           | `#4a4a4a` | 8,86:1  | 4,5:1    |
| Lien, bouton secondaire, anneau de focus   | `#0b57d0` | 6,39:1  | 4,5:1    |
| Texte blanc sur bouton principal `#0b57d0` | `#ffffff` | 6,39:1  | 4,5:1    |
| Message d'erreur                           | `#b3261e` | 6,54:1  | 4,5:1    |
| Message de succès                          | `#146c2e` | 6,53:1  | 4,5:1    |
| Bordure des champs                         | `#767676` | 4,54:1  | 3:1      |

axe-core ne relève aucune violation WCAG A ou AA (jusqu'à 2.2) sur les pages de l'application, en français et en anglais (`e2e/accessibility.spec.ts`).
