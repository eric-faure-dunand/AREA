# Front-end : résultats du code exploratoire

Résultats de l'issue #11, pour le **client web**. Les candidats, les critères et le plan de PoC viennent de [FRONTEND.md](FRONTEND.md) (#10). Le client mobile n'est pas couvert ici (voir section 6).

## 1. Code conservé

| Candidat | Code |
|---|---|
| React + Vite (TypeScript) | [poc/frontend/react](../../../poc/frontend/react) |
| Vue 3 + Vite (TypeScript) | [poc/frontend/vue](../../../poc/frontend/vue) |
| Svelte 5 + Vite, sans SvelteKit (TypeScript) | [poc/frontend/svelte](../../../poc/frontend/svelte) |
| Angular, sans rendu serveur (TypeScript) | [poc/frontend/angular](../../../poc/frontend/angular) |
| Partie commune | [poc/frontend/shared](../../../poc/frontend/shared) |
| Tests fonctionnels | [poc/frontend/e2e](../../../poc/frontend/e2e) |

La **même application** est écrite avec les quatre candidats :

- une page d'inscription (adresse e-mail, mot de passe) avec un sélecteur de langue français / anglais ;
- l'envoi du formulaire par un client **généré depuis un contrat OpenAPI d'exemple** ([shared/openapi.yaml](../../../poc/frontend/shared/openapi.yaml)) ; les réponses `201`, `400` et `409` sont déclarées dans le contrat ;
- la liste des services, lue dans le catalogue `about.json` servi par une API factice ([shared/mock-api](../../../poc/frontend/shared/mock-api/server.mjs)) : aucun service n'est écrit dans le code des clients ;
- un service piégé dont la description vaut `<img src=x onerror="window.__xss = true">`.

Pour que la comparaison porte sur le framework et rien d'autre, les quatre candidats partagent le contrat, le catalogue, les traductions ([shared/locales](../../../poc/frontend/shared/locales)), la feuille de style et le même client HTTP (`openapi-fetch`, fichier `api.ts` identique).

Chaque candidat est construit dans Docker puis servi par nginx avec une **CSP stricte** ([shared/nginx.conf](../../../poc/frontend/shared/nginx.conf)) : `script-src 'self'; style-src 'self'; base-uri 'none'`, sans `unsafe-inline` ni `unsafe-eval`.

Tests :

- **unitaires** : 4 par candidat (catalogue affiché, description HTML inerte, changement de langue, erreur `409`), plus 3 pour le builder en React et en Vue, et 5 pour le modèle de workflow commun ;
- **fonctionnels** : la même suite Playwright est jouée contre les quatre conteneurs ([e2e/tests/poc.spec.ts](../../../poc/frontend/e2e/tests/poc.spec.ts), 8 tests par candidat), plus 8 tests de builder pour React et Vue ([e2e/tests/builder.spec.ts](../../../poc/frontend/e2e/tests/builder.spec.ts)).

Les commandes pour tout reproduire sont dans [poc/frontend/README.md](../../../poc/frontend/README.md).

## 2. Environnement et versions

Ubuntu 24.04, Node.js 22.23.5, Docker 29.1.3, Playwright 1.65.1 (Chromium), axe-core 4.14.1. Vite 8.4, Vitest 5.1.2 et oxlint 1.96 pour tous les candidats (Vite 8.3.8 embarqué par Angular).

| Candidat | Framework | i18n | Tests de composants | TypeScript |
|---|---|---|---|---|
| React | React 19.3.1 | i18next 27.2.10 + react-i18next 18.0.3 | Testing Library React 16.3.3 | 7.0.2 |
| Vue | Vue 3.5.46 | vue-i18n 11.4.24 | Testing Library Vue 8.1.0 | 6.0.3 (vue-tsc ne suit pas encore TypeScript 7) |
| Svelte | Svelte 5.59.2 | svelte-i18n 4.0.1 | Testing Library Svelte 5.4.2 | 6.0.3 |
| Angular | Angular 22.3.0 | @ngx-translate/core 18.1.0 | Testing Library Angular 19.6.0 | 6.0.3 |

## 3. Résultats W1 à W6

Suite fonctionnelle finale : **48 tests réussis, 0 échec** (32 sur l'application commune, 16 sur les builders ; les 16 tests de builder de Svelte et Angular sont volontairement ignorés).

| Scénario | React | Vue | Svelte | Angular |
|---|---|---|---|---|
| Tests unitaires | 7/7 | 7/7 | 4/4 | 4/4 |
| Build, vérification des types, lint | OK | OK | OK | OK |
| **W1** Build Docker, servi par nginx | OK | OK | OK | OK |
| **W1 / WS2** Aucune violation de la CSP stricte | Oui | Oui | Oui | **Non avec la configuration par défaut**, oui après correction (section 5) |
| **W2** Deux langues, attribut `lang` de la page mis à jour | Oui | Oui | Oui | Oui, avec ngx-translate (section 5) |
| **W2 / WE4** axe-core, règles WCAG 2.0 à 2.2 A et AA, en français et en anglais | 0 violation | 0 violation | 0 violation | 0 violation |
| **W2** Formulaire rempli et envoyé au clavier seul | Oui | Oui | Oui | Oui |
| **W3 / WE5** Appel typé : `201` accepté puis `409` déclaré affiché | Oui | Oui | Oui | Oui |
| **W4** Services affichés = services du catalogue servi | Oui | Oui | Oui | Oui |
| **W5 / WS1** Description `<img onerror>` affichée comme du texte, aucun script exécuté | Oui | Oui | Oui | Oui |

### W6 : dépendances et taille du build

Mesuré par `node measure.mjs`, **avant l'ajout des builders** (application commune seule) :

| Candidat | Dépendances directes (prod) | Paquets installés (prod / total) | `npm audit --omit=dev` | `npm audit` | JS + CSS (gzip) |
|---|---|---|---|---|---|
| React | 5 | 12 / 100 | 0 | 0 | 280,1 kB (87,6 kB) |
| Vue | 3 | 32 / 214 | 0 | 5 modérées | 137,1 kB (49,4 kB) |
| Svelte | 2 | 54 / 146 | **2 modérées** | 2 modérées | 110,6 kB (37,8 kB) |
| Angular | 9 | 12 / 316 | 0 | 0 | 214,0 kB (66,8 kB) |

- **Vue** : les 5 vulnérabilités modérées viennent uniquement des outils de test (`@testing-library/vue` → `@vue/test-utils` → `js-beautify` → `editorconfig` / `glob` / `minimatch`) ; rien dans le code livré. `npm audit fix` propose une correction.
- **Svelte** : `svelte-i18n` 4.0.1, dernière version, déclare `esbuild` 0.19 comme dépendance d'exécution ; l'avis GHSA-67mh-4wv8-2f99 concerne le serveur de développement d'esbuild. La seule correction proposée est de revenir à `svelte-i18n` 3.7.1 (changement cassant).
- **Angular** : peu de paquets livrés, mais 316 paquets installés pour construire, soit trois fois React.

## 4. Prototypes du builder (W7, W8)

### Choix des deux candidats

Le plan prévoit les prototypes de builder dans les deux candidats les mieux placés après W1 à W6. Les règles de départage de [FRONTEND.md §8](FRONTEND.md#8-règles-de-notation-et-honnêteté) sont appliquées dans l'ordre :

1. **Accessibilité** : égalité (0 violation axe pour les quatre, formulaire au clavier pour les quatre) ;
2. **Sécurité** : React (aucune vulnérabilité, CSP stricte sans réglage) > Vue (vulnérabilités en développement seulement) > Svelte (vulnérabilités dans les dépendances de production) > Angular (CSP stricte en échec par défaut).

Les prototypes sont donc faits en **React** (React Flow 13.0.3 pour le canvas) et en **Vue** (Vue Flow 1.48.2).

### Ce qui est prototypé

Les deux formes partagent le même modèle de workflow, sans dépendance ([shared/builder/workflow.ts](../../../poc/frontend/shared/builder/workflow.ts)), et le même workflow de référence : « Review demandée » de [WORKFLOWS.md §6.2](../../architecture/WORKFLOWS.md) (1 trigger, 1 condition, 4 réactions dans la branche vraie dont `{{ node_3.event_url }}`, 1 réaction dans la branche fausse).

- **Liste d'étapes** (`#/liste`) : le trigger, la condition, puis les deux branches côte à côte ; chaque réaction a ses paramètres, un choix « Donnée à insérer » limité aux nœuds antérieurs, et des boutons Monter / Descendre / Supprimer.
- **Canvas** (`#/canvas`) : les nœuds sont placés et reliés automatiquement (pas de liaison à la souris) ; le nœud sélectionné (clic, ou Tab puis Entrée) s'édite dans un panneau latéral qui réutilise les mêmes éditeurs.

La bibliothèque de graphes n'est chargée que sur la page canvas (import différé).

### Résultats

| Mesure | Liste React | Liste Vue | Canvas React | Canvas Vue |
|---|---|---|---|---|
| Aucune violation de la CSP stricte | Oui | Oui | Oui | Oui |
| axe-core WCAG A et AA | 0 violation | 0 violation | 0 après correction du lien d'attribution (section 5) | 0 violation |
| **Chaîne construite au clavier seul** (critère éliminatoire) : ajout d'une réaction, saisie, insertion de `{{ trigger.pr_title }}`, déplacement | Oui | Oui | Oui | Oui |
| Appuis sur Tab mesurés pendant ce parcours | 54 + 72 + 1 + 1 | 54 + 72 + 1 + 1 | 22 + 22 + 9 + 1 + 1 | 15 + 15 + 8 + 1 + 1 |
| 20 réactions ajoutées (25 au total), dernière réaction éditable | Oui | Oui | Oui, après recadrage (section 5) | Oui, après recadrage (section 5) |
| Durée des 20 ajouts dans le test | 1,8 s | 2,0 s | 0,9 s | 1,2 s |
| Zoom nécessaire pour afficher 25 réactions | sans objet (la page s'allonge) | sans objet | 0,22 | 0,23 |
| Textes d'accessibilité intégrés à la bibliothèque | sans objet | sans objet | En anglais par défaut, traduisibles (`ariaLabelConfig`) | En anglais, **non configurables** |
| Build JS + CSS gzip : page principale / chargé en plus pour le canvas | 91,0 kB / — | 55,1 kB / — | 91,0 kB / + 85,0 kB | 55,1 kB / + 48,9 kB |

Observations :

- **Clavier** : les quatre prototypes passent le critère éliminatoire. Dans la liste, tous les éditeurs sont ouverts : après l'ajout, il faut 72 appuis sur Tab pour revenir au champ de la nouvelle réaction, car le focus reste sur le bouton « Ajouter ». Dans les deux formes, un vrai builder doit déplacer le focus sur l'élément ajouté et offrir des raccourcis (replier les réactions, liens d'évitement).
- **Nombre de nœuds non borné (BF4)** : la liste grandit simplement vers le bas. Le canvas doit dézoomer à 0,22 pour montrer 25 réactions : à cette échelle, les libellés des nœuds (12 px) mesurent moins de 3 px et ne sont plus lisibles sans zoomer à nouveau.
- **Lisibilité de la condition (BF2)** : le canvas montre les deux branches et leurs flèches d'un coup d'œil ; la liste les montre en deux colonnes, sans flèche.
- **Mapping des données (BF3)** : identique dans les deux formes, puisque le même éditeur est utilisé ; seules les clés des nœuds antérieurs de la même branche sont proposées (tests unitaires du modèle).
- **Effort (BF5)** : à modèle égal, le canvas demande en plus le calcul de la disposition, la synchronisation de la sélection et le recadrage, et il a produit les trois problèmes de la section 5 ; la liste n'en a produit aucun.

## 5. Problèmes rencontrés

| Candidat | Problème observé | Ce qui a été fait |
|---|---|---|
| Angular | Avec la configuration de production par défaut, 3 violations de la CSP : `base-uri` (balise `<base href="/">` du gabarit), `style-src-elem inline` (CSS critique insérée dans `index.html`) et `script-src-elem inline` (script qui active la feuille de style). **Conséquence visible** : la page s'affiche sans style (fond du bouton `rgb(239, 239, 239)` au lieu de `rgb(11, 87, 208)`), alors qu'axe ne relève rien | `optimization.styles.inlineCritical: false` dans `angular.json` et suppression de `<base href>` (sans routeur ; avec routeur, il faudrait `APP_BASE_HREF` ou `base-uri 'self'`). Tests réussis ensuite |
| Angular | L'i18n intégrée (`@angular/localize`) produit **un build par langue** : impossible de changer de langue sur la page sans la recharger | Bibliothèque externe `@ngx-translate/core` |
| Angular | Le gabarit `--minimal` n'active pas `strict` dans `tsconfig.json`, ne génère pas de tests et ajoute `@angular/router` sans l'utiliser | `strict` activé, cible de test Vitest ajoutée, routeur retiré |
| Vue, Svelte, Angular | Les gabarits restent sur TypeScript 6 (vue-tsc, svelte-check et le compilateur Angular ne prennent pas TypeScript 7) ; seul React utilise TypeScript 7 | Aucun : versions des gabarits conservées |
| Svelte | Sous jsdom, Svelte 5 se charge dans sa version serveur : les 4 tests échouent avec « `mount(...)` is not available on the server » | `resolve.conditions: ["browser"]` pendant les tests (`vite.config.ts`) |
| React | React Flow 13 passe à `onNodesChange` un objet `NodeChangeset` et non plus un tableau : `changes.find` n'existe plus (erreur de compilation) | `changes.getByType("select")` |
| React | Avec des nœuds contrôlés, la sélection au clavier (Tab puis Entrée) n'est remontée que par `onNodesChange`, pas par `onNodeClick` | Sélection lue dans `onNodesChange` (clic et clavier) |
| React | Le lien d'attribution de React Flow échoue à axe : contraste 2,84:1 (texte `#999` sur blanc) et cible de 50 × 14 px | Lien conservé, restylé dans [builder.css](../../../poc/frontend/shared/builder/builder.css) |
| React, Vue | Les nœuds ajoutés sortent du canvas : la vue n'est pas recadrée, et le zoom minimal par défaut (0,5) ne permet pas d'afficher 25 réactions | Recadrage à chaque ajout et zoom minimal à 0,2 dans les deux prototypes |
| React, Vue | Une liste déroulante qui insère la donnée dès son changement de valeur l'insère à chaque flèche du clavier | Liste déroulante + bouton « Insérer » séparé |
| Tests | Les arêtes de React Flow portent aussi un `data-id` commençant par `node_` : un premier comptage des nœuds renvoyait 51 au lieu de 26 | Sélecteur limité aux classes de nœuds |

## 6. Ce qui n'est pas couvert

- **Client mobile** (M1 à M8 de FRONTEND.md) : à faire par le responsable du client mobile, Hilal.
- **Builder en Svelte et Angular** : non prototypé (choix des deux candidats ci-dessus). Svelte Flow existe chez les auteurs de React Flow ; aucune bibliothèque de graphes officielle n'a été identifiée pour Angular.
- **Critères non mesurés** : compatibilité Safari et Firefox (tests joués sur Chromium seulement), lecteur d'écran réel (seul axe et le clavier ont été vérifiés), courbe d'apprentissage de l'équipe (WP8), historique des vulnérabilités (WP5.3), gestion des sessions (WP5.4 : dépend du serveur).
- La suite fonctionnelle s'arrête au premier écran de chaque scénario : elle ne remplace pas l'audit d'accessibilité du produit final (#48).
