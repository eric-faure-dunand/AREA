# Standards de code

Ce document fixe les standards de l'équipe pour les trois projets : **serveur** (NestJS), **client web** (React + Vite) et **client mobile** (React Native + Expo), tous en TypeScript, avec PostgreSQL. Le choix de ces technologies est justifié dans [BENCHMARK.md](../BENCHMARK.md).

Il sert de référence à deux contrôles :

- **le linter**, qui vérifie automatiquement ce qui peut l'être (section 7) ;
- **la relecture des PR**, qui vérifie le reste avec la checklist du [modèle de PR](../../.github/pull_request_template.md) (section 8).

Chaque règle a un identifiant (`NOM-1`, `SEC-2`…). Un relecteur qui refuse une modification **cite l'identifiant de la règle** non respectée.

## 1. Langue et formatage

| ID | Règle | Vérifié par |
|---|---|---|
| LANG-1 | Les **identifiants** (variables, fonctions, classes, fichiers, routes, tables) sont **en anglais** | Relecture |
| LANG-2 | Les **commentaires** sont **en français** ; la documentation de `doc/` est en français | Relecture |
| LANG-3 | Les textes affichés à l'utilisateur ne sont jamais écrits en dur dans le code des clients : ils passent par les fichiers de traduction ([ACCESSIBILITY_I18N_TASKS.md](../Frontend/tasks/ACCESSIBILITY_I18N_TASKS.md)) | Relecture, test de L4 |
| FMT-1 | Le formatage est fait par **Prettier avec ses réglages par défaut** : 2 espaces, guillemets doubles, points-virgules, lignes de 80 caractères, virgules finales | Prettier (CI) |
| FMT-2 | Aucun formatage à la main ne contredit Prettier ; aucune configuration Prettier propre à un projet | Prettier (CI) |
| FMT-3 | Fichiers en UTF-8, fins de ligne LF, une ligne vide en fin de fichier | Prettier, `.editorconfig` |

## 2. Nommage

### 2.1 Code TypeScript

| ID | Élément | Convention | Exemple |
|---|---|---|---|
| NOM-1 | Fichiers | **camelCase**, avec le suffixe du rôle NestJS ou de test | `workflowEngine.service.ts`, `workflowList.tsx`, `workflowEngine.spec.ts` |
| NOM-2 | Variables, fonctions, méthodes | camelCase, nom qui dit ce que c'est ou ce que ça fait | `activeWorkflows`, `findByOwner()` |
| NOM-3 | Classes, interfaces, types, enums, composants React | PascalCase, sans préfixe `I` ni suffixe `Type` | `WorkflowEngine`, `RunStatus`, `WorkflowList` |
| NOM-4 | Constantes globales | UPPER_SNAKE_CASE | `MAX_RETRY_ATTEMPTS` |
| NOM-5 | Booléens | Préfixe `is`, `has`, `can` ou `should` | `isActive`, `hasExpired` |
| NOM-6 | Hooks React | Préfixe `use` | `useWorkflows` |
| NOM-7 | Pas d'abréviation obscure ni de nom générique (`data`, `tmp`, `obj`, `doStuff`) ; les abréviations courantes (`id`, `url`, `api`) sont permises | — |

### 2.2 Base de données (PostgreSQL)

| ID | Règle | Exemple |
|---|---|---|
| NOM-10 | Tables en **snake_case, au pluriel** | `users`, `external_identities`, `service_connections` |
| NOM-11 | Colonnes en snake_case ; clé primaire `id` ; clé étrangère `<entité au singulier>_id` | `user_id`, `created_at` |
| NOM-12 | Horodatages `created_at` et `updated_at` sur chaque table métier | — |
| NOM-13 | Contraintes et index nommés explicitement | `uq_external_identities_provider_subject` |
| NOM-14 | Le schéma ne change **que par une migration** commitée, jamais à la main | — |

La conversion entre le camelCase du code et le snake_case de la base est faite par l'ORM.

### 2.3 API HTTP

| ID | Règle | Exemple |
|---|---|---|
| NOM-20 | Routes en **kebab-case**, ressources **au pluriel** | `GET /workflows`, `POST /service-connections` |
| NOM-21 | Sous-ressource sur un seul niveau | `GET /workflows/{id}/runs` |
| NOM-22 | Champs JSON en **camelCase** | `{ "createdAt": "…" }` |
| NOM-23 | Les erreurs renvoient un **code stable** que les clients traduisent, jamais un message à afficher | `{ "code": "WORKFLOW_INVALID_REFERENCE", "node": "node_2" }` |

## 3. Clean code

| ID | Règle | Vérifié par |
|---|---|---|
| CC-1 | Une fonction fait **une seule chose** ; son nom le dit | Relecture |
| CC-2 | Seuils indicatifs : fonction ≤ 40 lignes, complexité cyclomatique ≤ 10, fichier ≤ 300 lignes, ≤ 4 paramètres. Ils produisent un **avertissement**, pas une erreur : le relecteur décide si le dépassement est justifié | ESLint (avertissement), relecture |
| CC-3 | TypeScript en mode **strict** dans les trois projets | `tsconfig.json` |
| CC-4 | `any`, `@ts-ignore` et `@ts-expect-error` sont **interdits sauf justification** : la désactivation de la règle porte un commentaire qui explique pourquoi | ESLint (erreur) |
| CC-5 | Les assertions de type (`as`) sont évitées ; si elles sont nécessaires, un commentaire dit pourquoi le type est sûr | Relecture |
| CC-6 | Pas de code mort, pas de code commenté, pas de `console.log` laissé dans le code | ESLint, relecture |
| CC-7 | Pas de nombre ou de chaîne « magique » : une constante nommée ou une valeur de configuration | Relecture |
| CC-8 | Pas de duplication : un même traitement écrit deux fois est factorisé | Relecture |
| CC-9 | Les erreurs ne sont jamais ignorées : un `catch` traite l'erreur, la relance ou la journalise | ESLint, relecture |
| CC-10 | Un commentaire explique **pourquoi**, pas ce que fait le code ; les fonctions publiques des services ont un commentaire de documentation | Relecture |

### Tests

| ID | Règle | Vérifié par |
|---|---|---|
| TEST-1 | Chaque PR ajoute des **tests unitaires et fonctionnels** de la partie ajoutée ([HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#pull-request)) ; aucun seuil de couverture chiffré n'est imposé | Relecture |
| TEST-2 | Les tests couvrent le cas de **succès** et au moins un cas d'**échec** | Relecture |
| TEST-3 | Fichiers de test nommés `<fichier testé>.spec.ts` ou `.spec.tsx`, à côté du fichier testé | Relecture |
| TEST-4 | Un test ne dépend ni d'un service tiers réel ni de l'ordre d'exécution des autres tests | Relecture, CI |

## 4. Architecture

### 4.1 Serveur (NestJS)

| ID | Règle |
|---|---|
| ARCH-1 | **Un module NestJS par domaine** : par exemple `auth`, `users`, `serviceConnections`, `connectors`, `workflows`, `runs`, `hooks` |
| ARCH-2 | Chaque module suit la même structure : **controller** (HTTP), **service** (logique métier), accès aux données (repository de l'ORM) ; DTO dans un dossier `dto/` |
| ARCH-3 | Le **controller ne contient aucune logique métier** ni accès à la base : il valide l'entrée (DTO), appelle le service et renvoie le résultat |
| ARCH-4 | La **logique métier est dans les services**, fournis par l'injection de dépendances de NestJS ; un service se teste sans serveur HTTP |
| ARCH-5 | Un module n'utilise un autre module que par les **providers qu'il exporte**, jamais en important ses fichiers internes |
| ARCH-6 | Chaque connecteur (GitHub, Discord…) implémente la **même interface** de connecteur ; ajouter un service ne modifie pas le moteur de workflow |
| ARCH-7 | Le module `hooks` tourne dans le serveur et n'utilise les autres modules que par leurs exports (ARCH-5) ; il ne duplique pas la logique métier. **Révisé le 30/12/2026** ([ARCHITECTURE.md §5](../architecture/ARCHITECTURE.md#5-décision--pas-de-worker-séparé-au-mvp)) ; ancienne règle : « Le worker de hooks réutilise les modules du serveur ; il ne duplique pas la logique métier » |
| ARCH-8 | Chaque route est décrite dans l'**OpenAPI**, réponses d'erreur comprises |
| ARCH-9 | La configuration est lue par le module de configuration de NestJS, jamais par `process.env` dispersé dans le code |

### 4.2 Clients (web et mobile)

| ID | Règle |
|---|---|
| ARCH-20 | Organisation **par type** : `components/`, `pages/` (web) ou `screens/` (mobile), `hooks/`, `api/`, `i18n/`, `styles/` |
| ARCH-21 | Les appels au serveur passent **uniquement par le client généré depuis l'OpenAPI**, dans `api/` ; aucun `fetch` ailleurs |
| ARCH-22 | **Aucune logique métier dans les clients** : la validation des workflows et l'exécution sont sur le serveur ; les clients affichent ses erreurs |
| ARCH-23 | Le catalogue des services est lu depuis le serveur, **jamais codé en dur** |
| ARCH-24 | Les composants d'affichage ne font pas d'appel réseau : ils reçoivent leurs données d'un hook ou d'une page |

### 4.3 Code partagé

| ID | Règle |
|---|---|
| ARCH-30 | Seuls les **types générés depuis l'OpenAPI** sont partagés entre le serveur et les clients ; chaque client les génère lui-même. Aucun paquet commun à maintenir |
| ARCH-31 | Un type généré n'est jamais modifié à la main : on corrige la description OpenAPI du serveur |

## 5. Sécurité

| ID | Règle | Vérifié par |
|---|---|---|
| SEC-1 | **Aucun secret** (clé d'API, mot de passe, clé de chiffrement, secret OAuth) dans le dépôt ni dans une image : uniquement des variables d'environnement, avec un fichier d'exemple aux valeurs factices | Relecture |
| SEC-2 | **Aucun jeton, mot de passe ni donnée personnelle dans les logs** ni dans les réponses d'erreur | Relecture, test de SC-7 |
| SEC-3 | **Toute entrée est validée par un DTO** (`class-validator`) ; le `ValidationPipe` global refuse les champs inconnus | Relecture |
| SEC-4 | **Requêtes SQL paramétrées uniquement**, via l'ORM ou ses paramètres ; jamais de requête construite par concaténation | Relecture |
| SEC-5 | **Aucune évaluation de code** : pas de `eval`, `new Function` ni moteur de gabarits qui exécute des expressions ; la substitution `{{ nœud.clé }}` remplace des données | ESLint (`no-eval`, `no-implied-eval`, `no-new-func`) |
| SEC-6 | **Aucun HTML injecté** : pas de `dangerouslySetInnerHTML` ; le contenu venant des services tiers s'affiche comme du texte | ESLint (`react/no-danger`) |
| SEC-7 | **Routes privées protégées par défaut** : le garde d'authentification est global, une route publique est marquée explicitement | Relecture, test de U8 |
| SEC-8 | **Jetons des services tiers chiffrés** en base par la couche unique de SEC-CRYPTO ; jamais renvoyés aux clients | Relecture, tests de SEC-CRYPTO |
| SEC-9 | **Erreurs sans détails internes** : pas de trace d'exécution, de requête SQL ni de chemin de fichier dans une réponse | Relecture |
| SEC-10 | Côté mobile, le jeton de session est dans le **stockage sécurisé**, jamais dans un stockage en clair | Relecture |

## 6. Git et pull requests

Les branches, le format des commits (`add`, `change`, `remove`) et le nombre de relecteurs sont décrits dans [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md). Ils ne sont pas répétés ici.

## 7. Outillage

| Outil | Rôle | Réglage |
|---|---|---|
| **Prettier** | Formatage (FMT-1 à FMT-3) | Réglages par défaut, aucun fichier de configuration de style |
| **ESLint** | Règles de code | Configuration partagée par les trois projets, plus les règles propres à chacun. Les règles communes sont dans [`project/eslintTeamRules.mjs`](../../project/eslintTeamRules.mjs) (utilisé par le serveur) |
| `typescript-eslint` | Règles TypeScript | Configuration `strict` et `stylistic` |
| `eslint-config-prettier` | Évite les conflits entre ESLint et Prettier | — |
| Plugins React (web, mobile) | `react`, `react-hooks`, `jsx-a11y` (web) | Règles recommandées |
| `.editorconfig` | Encodage, fins de ligne, indentation dans l'éditeur | Aligné sur Prettier |

Correspondance entre les règles du document et celles d'ESLint :

| Règle | Règle ESLint | Niveau |
|---|---|---|
| NOM-1 | `unicorn/filename-case` (camelCase) | Erreur |
| NOM-2 à NOM-6 | `@typescript-eslint/naming-convention` | Erreur |
| CC-2 | `max-lines-per-function` (40), `complexity` (10), `max-lines` (300), `max-params` (4) | **Avertissement** |
| CC-4 | `@typescript-eslint/no-explicit-any`, `@typescript-eslint/ban-ts-comment` (avec description obligatoire), `@eslint-community/eslint-comments/require-description` | Erreur |
| CC-6 | `no-console`, `@typescript-eslint/no-unused-vars` | Erreur |
| CC-9 | `no-empty`, `@typescript-eslint/no-floating-promises` | Erreur |
| SEC-5 | `no-eval`, `no-implied-eval`, `no-new-func` | Erreur |
| SEC-6 | `react/no-danger` | Erreur |

**Règle de blocage :** une **erreur** de lint ou de formatage fait échouer la CI et **bloque le merge** ([CI.md](CI.md)). Un **avertissement** n'est pas bloquant : il est signalé et le relecteur décide s'il est acceptable.

La mise en place du linter dans chaque projet est suivie dans [#157](https://github.com/eric-faure-dunand/AREA/issues/157) (web), [#158](https://github.com/eric-faure-dunand/AREA/issues/158) (mobile) et [#156](https://github.com/eric-faure-dunand/AREA/issues/156) (serveur).

## 8. Relecture

Le **[modèle de PR](../../.github/pull_request_template.md)** contient la checklist de relecture. Le relecteur :

1. vérifie que la CI est verte (lint, formatage, tests, build) ;
2. parcourt la checklist : conventions, clean code, architecture, sécurité, tests ;
3. pour chaque point non respecté, laisse un commentaire qui **cite l'identifiant de la règle** (par exemple « ARCH-3 : logique métier dans le controller ») ;
4. n'approuve que si chaque point est respecté ou si l'écart est justifié dans la PR ;
5. laisse toujours un **commentaire de synthèse** : une approbation vide n'est pas acceptée.

La procédure complète (qui relit, délai, traces) est dans [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#relecture).

## 9. Exceptions et évolution

- Une **exception** à une règle est permise si elle est justifiée : commentaire dans le code (et désactivation locale de la règle ESLint avec sa raison), ou explication dans la description de la PR.
- Une règle qui gêne souvent se **modifie dans ce document**, par une PR relue comme les autres, et la configuration du linter suit dans la même PR.
- Une règle ajoutée ne s'applique qu'au code nouveau ou modifié ; le code existant est mis en conformité quand on le touche.
