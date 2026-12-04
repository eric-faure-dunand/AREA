# Front-end : document de sélection (client web et client mobile)

## 1. Technologies considérées

| Candidat | Famille | Versions testées dans le PoC |
|---|---|---|
| **React + Vite** (TypeScript) | Bibliothèque | React 19.3.1, Vite 8.4.0, TypeScript 7.0.2 |
| **Vue 3 + Vite** (TypeScript) | Framework progressif | Vue 3.5.46, Vite 8.4.0, TypeScript 6.0.3 |
| **Svelte 5 + Vite**, sans SvelteKit (TypeScript) | Compilateur | Svelte 5.59.2, Vite 8.4.0, TypeScript 6.0.3 |
| **Angular**, sans rendu serveur | Framework complet | Angular 22.3.0, TypeScript 6.0.3 |

## 2. Comparaison effectuée

La même application a été écrite avec les quatre candidats ([poc/frontend](../../../poc/frontend)) :

- une page d'inscription en français et en anglais, envoyée par un client généré depuis un contrat OpenAPI d'exemple, qui gère une erreur `409` déclarée ;
- la liste des services, lue dans un catalogue `about.json` servi par une API factice ;
- un service dont la description contient `<img src=x onerror=…>`.

Le contrat, le catalogue, les traductions, les styles et le client HTTP sont **communs** : seule la partie propre au framework change. Chaque candidat est construit dans Docker et servi par nginx avec une CSP stricte (`script-src 'self'; style-src 'self'`, sans `unsafe-inline` ni `unsafe-eval`). La même suite Playwright, avec axe-core, est jouée contre les quatre conteneurs.

Les deux formes de builder (liste d'étapes et canvas) ont ensuite été prototypées avec les deux candidats les mieux placés, React et Vue, sur le workflow « Review demandée » de [WORKFLOWS.md](../../architecture/WORKFLOWS.md) (section 4 de [FRONTEND_POC.md](FRONTEND_POC.md#4-prototypes-du-builder-w7-w8)).

### 2.1 Commandes pour reproduire

Depuis `poc/frontend`, avec Node.js 22 et Docker Compose ([README](../../../poc/frontend/README.md)) :

| Vérification | Commande |
|---|---|
| Installer | `for d in shared react vue svelte angular e2e; do (cd "$d" && npm ci); done` |
| Tests unitaires | `npm test` dans `shared/` et dans chaque candidat |
| Lancer les quatre candidats (ports 8081 à 8084) | `docker compose up -d --build` |
| Tests fonctionnels : CSP, axe, langues, clavier, API, catalogue, XSS, builder | `cd e2e && npx playwright install chromium && npm test` |
| Audit des dépendances et taille des builds | `node measure.mjs` |

Résultat de la suite fonctionnelle : **48 tests réussis, 0 échec**.

## 3. Évaluation selon les critères de #10

Seuls les critères couverts par le PoC sont évalués. Les autres sont listés en section 3.3 : aucune affirmation n'est faite à leur sujet.

### 3.1 Critères éliminatoires

| Critère | React | Vue | Svelte | Angular |
|---|---|---|---|---|
| **WE1** Client seul, build statique servi depuis Docker | Oui | Oui | Oui | Oui |
| **WE2** Éditeur de nœuds avec mapping de données | Oui (liste et canvas) | Oui (liste et canvas) | Non évalué | Non évalué |
| **WE3** Deux langues avec une solution maintenue | Oui (i18next) | Oui (vue-i18n) | Oui (svelte-i18n) | Oui, avec ngx-translate : l'i18n intégrée fait un build par langue |
| **WE4** Auditable avec axe-core | Oui, 0 violation | Oui, 0 violation | Oui, 0 violation | Oui, 0 violation |
| **WE5** Client OpenAPI typé | Oui | Oui | Oui | Oui |
| **WS1** Échappement par défaut | Oui | Oui | Oui | Oui |
| **WS2** CSP stricte sans `unsafe-eval` | Oui | Oui | Oui | **Non par défaut** : 3 violations et page sans style ; oui après changement de configuration |
| **WS3** Dépendances verrouillées et auditables | Oui | Oui | Oui | Oui |

Aucun candidat n'est éliminé : l'échec d'Angular sur WS2 se corrige par la configuration (`inlineCritical: false`, retrait de `<base href>`), et WE2 n'a été mesuré que pour React et Vue.

### 3.2 Critères pondérés évalués

#### WP1 : accessibilité

- **Les quatre** : 0 violation axe (règles WCAG 2.0 à 2.2, niveaux A et AA) en français et en anglais ; formulaire rempli et envoyé au clavier seul ; attribut `lang` de la page mis à jour au changement de langue.
- **Builder** : la chaîne se construit au clavier seul avec les quatre prototypes (React et Vue, liste et canvas). Le canvas React Flow échouait à axe à cause de son lien d'attribution (contraste 2,84:1, cible de 50 × 14 px), corrigé par un style. Les textes d'accessibilité intégrés aux bibliothèques de graphes sont en anglais : React Flow permet de les traduire (`ariaLabelConfig`), **Vue Flow ne le permet pas**.

#### WP2 : builder de workflows

- **React** : React Flow 13 ; sélection au clavier remontée par `onNodesChange`.
- **Vue** : Vue Flow 1.48 ; même résultat fonctionnel.
- **Svelte, Angular** : non évalués.
- La forme du builder est traitée en section 4 ; avec la forme retenue (liste d'étapes), aucune bibliothèque de graphes n'est nécessaire.

#### WP3 : internationalisation

- **React** : i18next, changement de langue à chaud.
- **Vue** : vue-i18n, intégré à l'écosystème Vue.
- **Svelte** : svelte-i18n 4.0.1, qui embarque `esbuild` 0.19 dans ses dépendances de production (voir WP5).
- **Angular** : l'i18n intégrée (`@angular/localize`) produit un build par langue et ne change pas de langue sans recharger ; une bibliothèque externe (ngx-translate) a été nécessaire.

#### WP4 : intégration OpenAPI

Le même client (`openapi-typescript` + `openapi-fetch`) fonctionne à l'identique dans les quatre candidats : appel typé, réponse `201`, erreur `409` déclarée affichée. **Égalité.**

#### WP5 : sécurité

| Sous-critère | React | Vue | Svelte | Angular |
|---|---|---|---|---|
| WP5.1 Échappement | Contenu inerte ; `dangerouslySetInnerHTML` non utilisé | Contenu inerte ; `v-html` non utilisé | Contenu inerte ; `{@html}` non utilisé | Contenu inerte ; `[innerHTML]` non utilisé |
| WP5.2 CSP et dépendances | CSP stricte sans réglage ; `npm audit` : 0 | CSP stricte sans réglage ; 0 en production, 5 modérées dans les outils de test | CSP stricte sans réglage ; **2 modérées en production** (svelte-i18n → esbuild) | CSP stricte **après** réglage ; `npm audit` : 0 ; 316 paquets installés |

WP5.3 (historique des vulnérabilités) et WP5.4 (sessions) ne sont pas évalués.

#### WP7 : testabilité

- **React, Vue** : Vitest + Testing Library sans configuration particulière.
- **Svelte** : les tests échouent sous jsdom sans l'option `resolve.conditions: ["browser"]`.
- **Angular** : le gabarit minimal ne contient pas de tests ; la cible Vitest d'Angular a été ajoutée à la main, puis fonctionne.
- Les quatre passent la même suite Playwright sans adaptation.

#### WP9 : taille du build

JS + CSS compressés (gzip), application commune seule : Svelte 37,8 kB, Vue 49,4 kB, Angular 66,8 kB, React 87,6 kB. Avec le builder en liste : Vue 55,1 kB, React 91,0 kB.

### 3.3 Critères non évalués

| Critère | Raison |
|---|---|
| WE2 pour Svelte et Angular | Prototypes de builder faits seulement pour les deux candidats les mieux placés |
| WP6 Responsive et cohérence visuelle | Feuille de style commune : le PoC ne distingue pas les candidats |
| WP8 Courbe d'apprentissage et compétences de l'équipe | Non mesurée |
| WP5.3 Suivi des correctifs, WP5.4 Sessions et jetons | Non mesurés ; WP5.4 dépend du serveur |
| WP10 Maturité, communauté | Non mesurée |
| Navigateurs autres que Chromium, lecteur d'écran réel | Tests joués sur Chromium, avec axe et le clavier seulement |

## 4. Forme du builder

Grille BF1 à BF6 de [FRONTEND.md §6](FRONTEND.md#6-forme-du-builder-de-workflows-web-uniquement), sur les prototypes React et Vue :

| Critère | Liste d'étapes | Canvas |
|---|---|---|
| **Éliminatoire** : chaîne construite sans souris | Oui | Oui, parce que l'édition se fait dans un panneau latéral et que les nœuds sont reliés automatiquement : la liaison à la souris n'a pas d'équivalent clavier |
| BF1 Clavier et lecteur d'écran | 0 violation axe ; HTML natif (titres, listes, champs étiquetés) ; beaucoup d'appuis sur Tab car tous les éditeurs sont ouverts (54 + 72 dans le parcours testé) | 0 violation axe (React après correction de son lien d'attribution) ; moins d'appuis sur Tab (40 à 55) ; textes d'accessibilité de la bibliothèque en anglais |
| BF2 Lisibilité de la condition | Deux colonnes, sans flèches | Les deux branches et leurs flèches se voient d'un coup d'œil |
| BF3 Mapping des données | Identique : même éditeur, seules les clés des nœuds antérieurs sont proposées | Identique |
| BF4 Nombre de nœuds non borné | 25 réactions : la page s'allonge et reste lisible | 25 réactions : zoom à 0,22 pour tout afficher, libellés de moins de 3 px ; il a fallu ajouter un recadrage automatique |
| BF5 Effort de mise en œuvre et de test | Aucun problème rencontré | Disposition des nœuds, synchronisation de la sélection, recadrage, attribution : 4 problèmes à corriger dans le PoC |
| BF6 Intuitivité | Non mesurée (test avec des utilisateurs prévu en WC14) | Non mesurée |

**Forme retenue : liste d'étapes.** Elle passe le critère éliminatoire sans contournement, reste lisible quel que soit le nombre de réactions (BF4), et n'apporte aucune bibliothèque supplémentaire (BF5). Le canvas n'est meilleur que sur BF2 (lecture de la condition). Le défaut mesuré de la liste (nombre d'appuis sur Tab) se traite dans le builder réel : déplacer le focus sur la réaction ajoutée, replier les réactions non éditées. Cette décision sera consignée dans l'ADR de la tâche WB1.

## 5. Choix final : React + Vite + TypeScript

**Justification** (critères évalués) :

- **WP5.2** : React est le seul candidat sans aucune vulnérabilité signalée par `npm audit`, en production comme en développement, et il passe la CSP stricte sans réglage.
- **WE2, WP1** : React a passé tous les scénarios du builder ; React Flow permet de traduire ses textes d'accessibilité, ce qui laisse ouverte une vue graphique en lecture seule plus tard. Vue Flow ne le permet pas, ce qui poserait problème avec les deux langues exigées.
- **WE3, WP7** : i18next et Testing Library ont fonctionné sans configuration particulière, sans les contournements nécessaires pour Svelte (tests sous jsdom, dépendance vulnérable) et Angular (CSP, i18n, cible de test).
- React est le seul candidat dont l'outillage accepte déjà TypeScript 7, version utilisée côté serveur dans [BACKEND_POC.md](../../Backend/BACKEND_POC.md).

**Compromis acceptés** (observés dans le PoC) :

- le build est le plus lourd : 91,0 kB gzip contre 55,1 kB pour Vue avec le builder en liste (WP9, poids 4) ;
- l'application est assemblée à partir de bibliothèques séparées (i18n, client HTTP, tests) au lieu d'un ensemble intégré.

**Écart avec Vue.** Vue est un second proche : mêmes résultats sur l'accessibilité, l'OpenAPI et le builder, build plus léger. La différence porte sur la sécurité des dépendances (vulnérabilités dans ses outils de test) et sur les textes d'accessibilité de Vue Flow, ce qui compte seulement si une vue graphique est ajoutée. La compétence de l'équipe (WP8) n'a pas été mesurée : si elle était nettement en faveur de Vue, l'équipe devrait réévaluer ce choix en sprint planning et consigner la révision.

## 6. Ce que ce choix implique pour la suite

- WC1 à WC3 de [WEB_CLIENT.md](../../managment/tasks/WEB_CLIENT.md) : projet React + Vite + TypeScript, i18next, client généré par `openapi-typescript` et `openapi-fetch`, Vitest + Testing Library, Playwright + axe-core en CI.
- Le service du client web dans Docker Compose (D4) peut reprendre l'image du PoC : build Node.js puis nginx avec la CSP stricte.
- Les choix du framework et de la forme du builder sont à consigner dans des ADR (F7, WB1).

## 7. Client mobile

### 7.1 Comparaison effectuée

Deux candidats de [FRONTEND.md](../../Frontend/selection/FRONTEND.md#client-mobile-4-candidats) ont été prototypés : **Flutter** et **React Native (Expo)**, les deux envisagés par l'équipe. Kotlin Compose et Capacitor ne l'ont pas été, faute de temps (section 9 de FRONTEND.md) : Kotlin ne partage rien avec le web, et Capacitor dépend d'une WebView dont l'accessibilité avec TalkBack est incertaine.

La même application a été écrite avec les deux candidats, puis testée le 30/11 sur l'émulateur Android (Pixel 7, Android 15), en pilotant l'interface par `adb` et `uiautomator`. Le code exploratoire n'a pas été conservé dans le dépôt.

| Critère | Flutter 3.41 | React Native 0.86 (Expo 57) |
|---|---|---|
| **ME1** : APK produit dans Docker, sans service cloud | Oui, en 6 min 14 s | Oui, en 8 min 46 s |
| Espace disque pour le build | ≈ 10,4 Go | ≈ 10,5 Go |
| Taille de l'APK (arm64 + x86_64) | 35 Mo | 40 Mo |
| **ME2** : adresse du serveur testée (`GET /about.json`), enregistrée, conservée après redémarrage ; adresse invalide ou serveur injoignable refusés | Oui | Oui |
| **MS1** : jeton factice relu depuis le stockage sécurisé après redémarrage | Oui (`flutter_secure_storage`) | Oui (`expo-secure-store`) |
| **ME5** : chaque bouton et champ a un libellé, zones tactiles ≥ 48 dp | Oui | Oui |
| Trafic HTTP en clair refusé sauf exception de développement (`network_security_config`) | Configuré | Configuré |

Non vérifiés : l'écoute réelle avec TalkBack, Accessibility Scanner, et l'absence du jeton en clair dans les fichiers de l'application (l'image d'émulateur utilisée interdit `adb root`). Ils sont à vérifier sur le client réel.

### 7.2 Choix : React Native (Expo) + TypeScript

Les deux candidats ont passé les mêmes critères éliminatoires, avec des résultats proches. Le choix se fait donc sur la cohérence avec le reste de la stack :

- **même langage partout** : le client web est en React + TypeScript (section 5) et le serveur en NestJS (TypeScript). Les types générés depuis l'OpenAPI et les traductions peuvent être partagés, et tous les membres peuvent relire le code mobile ;
- **même modèle de composants que le web** : React, hooks, Testing Library ;
- l'APK se construit localement dans Docker, sans le service cloud d'Expo (EAS).

**Compromis acceptés** : build plus long (≈ 2 min 30 s de plus) et APK un peu plus lourd (5 Mo) ; le build demande le NDK Android (≈ 3 Go), téléchargé par Gradle.
