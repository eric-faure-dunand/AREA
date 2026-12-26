# ADR-004 : React pour le client web, React Native (Expo) pour le client mobile

- Statut : Acceptée
- Date / Sprint : décisions prises le 02/12/2026 (web) et le 04/12/2026 (mobile), consignées le 26/12/2026, milestone Final
- Auteur(s) : Florent ; la partie mobile résume le choix de Hilal ([FRONTEND_SELECTION.md §7](../../selection/technologies/FRONTEND_SELECTION.md), [C11 preuve 2](../../RNCP/C11.md#preuve-2--client-mobile))
- Tâche : AD-4 de [FEATURE.md](../../features/FEATURE.md)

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

- **Web** ([project/web](../../../project/web)) : écrans de compte livrés (#191) en français et en anglais, axe sans violation sur chaque page, conteneur nginx avec CSP stricte. Les types viennent de l'OpenAPI : un écart de contrat casse la compilation.
- **Mobile** ([project/mobile](../../../project/mobile)) : client initialisé (#182), APK produit par Docker (#188) et reconstruit par la CI sur chaque PR mobile (#198). Limites relevées dans [C11 preuve 2](../../RNCP/C11.md#preuve-2--client-mobile) : image de build d'environ 8 Go, APK pour `arm64-v8a` seulement.
- Les deux clients utilisent le même générateur de types et le même client HTTP (`openapi-typescript`, `openapi-fetch`).
