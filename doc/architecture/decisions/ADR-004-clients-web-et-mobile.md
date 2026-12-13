# ADR-004 : React pour le client web, React Native (Expo) pour le client mobile

- **Statut :** Acceptée
- **Date / Sprint :** décision prise les 02/12 (web) et 04/12 (mobile) en Sprint 1, consignée le 13/12/2026 (Sprint 3)
- **Auteurs :** Florent (web), Hilal (mobile)
- **Tâches :** AD-4 ([FEATURE.md](../../features/FEATURE.md)), F7 ([FRONTEND.md](../../Frontend/selection/FRONTEND.md))

## Pourquoi cet ADR

Le framework de chaque client fixe pour tout le projet le langage, l'outillage de test, la façon de consommer l'OpenAPI et d'atteindre WCAG AA. Revenir dessus après le MVP obligerait à réécrire les deux clients : c'est la décision la plus coûteuse à inverser côté client.

## Besoin

| Exigence du sujet | Conséquence |
|---|---|
| Client web : navigateurs courants, builder de workflows, WCAG AA, deux langues | Composants accessibles, i18n maintenue, éditeur de nœuds réalisable |
| Client mobile : Android, adresse du serveur configurable, APK produit par la stack | Build reproductible dans Docker, stockage sécurisé du jeton |
| Les deux : présentation seulement, contrat OpenAPI, frameworks full-stack déconseillés | Applications client seules, types générés depuis l'OpenAPI |

## Alternatives considérées

| Client | Alternative | Pourquoi elle n'est pas retenue **pour ce projet** |
|---|---|---|
| Web | Vue 3 + Vite | Second proche ; ses outils de test ajoutaient 5 vulnérabilités modérées et Vue Flow n'expose pas de textes d'accessibilité traduisibles, gênant avec deux langues |
| Web | Svelte 5 (sans SvelteKit) | `svelte-i18n` embarquait une dépendance vulnérable en production ; tests impossibles sous jsdom sans réglage |
| Web | Angular (sans rendu serveur) | Échoue à la CSP stricte avec sa configuration par défaut (page sans style) ; i18n intégrée sans changement de langue à chaud |
| Mobile | Flutter | Résultats équivalents sur tous les critères éliminatoires, mais un second langage (Dart) sans rien de commun avec le web et le serveur |
| Mobile | Kotlin Compose, Capacitor | Non prototypés faute de temps ; Kotlin ne partage rien avec le web, Capacitor dépend d'une WebView à l'accessibilité incertaine avec TalkBack |

## Preuves

- [FRONTEND_POC.md](../../selection/technologies/FRONTEND_POC.md) : même application dans les quatre candidats web, 48 tests fonctionnels (CSP stricte, axe, clavier, langues, appel typé, catalogue, XSS) et mesures des dépendances.
- [FRONTEND_SELECTION.md](../../selection/technologies/FRONTEND_SELECTION.md) §3 et §5 (web), §7 (mobile : APK construit dans Docker par Flutter et par Expo, adresse du serveur, stockage sécurisé, libellés).

## Décision

- **Web :** React + Vite + TypeScript, en application client seule ; i18next ; client HTTP `openapi-fetch` avec types générés par `openapi-typescript`.
- **Mobile :** React Native avec Expo + TypeScript, APK construit localement dans Docker, sans service cloud.

## Compromis et conséquences

- Build web plus lourd que Vue (91 kB contre 55 kB gzip avec le builder du PoC).
- Application web assemblée à partir de bibliothèques séparées (routage, i18n, client HTTP, tests).
- Build mobile plus long que Flutter (≈ 2 min 30 s de plus) et APK plus lourd de 5 Mo.
- Un seul langage (TypeScript) et un seul modèle de composants (React) pour les deux clients : les types générés et les traductions peuvent suivre les mêmes conventions, et chaque membre peut relire les deux clients.

## Résultat observé

- Le client web est initialisé dans `project/web` avec les standards de [CODING_STANDARDS.md](../../quality/CODING_STANDARDS.md) (ESLint, Prettier), des tests unitaires, des tests fonctionnels Playwright avec axe et un conteneur nginx à CSP stricte.
- Le client mobile est initialisé dans `project/mobile` (PR #182).
