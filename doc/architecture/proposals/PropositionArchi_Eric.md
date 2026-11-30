# Proposition d'architecture : stack TypeScript et nœud IA (Eric)

## Question architecturale (membre 1)

> **Comment isoler le fournisseur de modèle derrière une abstraction sans casser les key paths ?**

Cette question vient de la feature **AI-NODE** (3 points), dont je suis responsable. Elle est traitée en section 2, après la stack, parce que la réponse s'appuie sur des choix de la stack (schémas Zod partagés, typage des nœuds).

## 1. Stack technique proposée

> **Statut : proposition**. Chaque choix doit être confirmé (ou remplacé) par un POC pendant le Sprint 0 et consigné dans un ADR (ENG-ADR).

### 1.1 Vue d'ensemble

| Couche | Choix proposé | Alternatives étudiées | Preuve attendue (POC) |
|---|---|---|---|
| Serveur | **Node.js LTS + TypeScript + Fastify** (schémas Zod) | NestJS, Express, Python + FastAPI | Un endpoint validé par Zod, présent dans l'OpenAPI généré, validé par Schemathesis |
| Client web | **React + Vite + TypeScript** | Vue 3, Svelte, Angular | Prototype de builder avec React Flow : deux nœuds reliés, mapping édité au clavier |
| Client mobile | **React Native + Expo (TypeScript)**, Android **et iOS** | Flutter, Kotlin Multiplatform, natif, Capacitor | APK construit dans Docker ; même code lancé sur un simulateur iOS |
| Persistance | **PostgreSQL** (JSONB) + Drizzle ORM | MongoDB, SQLite ; Prisma comme ORM | Contrainte d'unicité qui bloque un événement dupliqué |
| Hooks | **Worker Node séparé** + pg-boss (file de tâches dans PostgreSQL) | BullMQ (exige Redis), simple cron | Un hook planifié qui survit à un redémarrage du worker, sans Redis |
| Dépôt | **Monorepo pnpm** (applications + paquets partagés) | Un dépôt par livrable | `pnpm -r build` et `pnpm -r test` en CI |
| CI/CD | **GitHub Actions** | GitLab CI | Lint + typecheck + tests + build sur chaque PR |
| Conteneurs | **Docker Compose** | Kubernetes | `docker compose up` produit serveur, web et APK |

L'idée directrice : **un seul langage**, TypeScript, pour le serveur, le worker, le web et le mobile.

### 1.2 TypeScript côté serveur : est-ce utile ?

| Apport | Pourquoi c'est utile pour AREA |
|---|---|
| **Un seul langage pour les 3 livrables** | Tout membre peut relire une PR serveur, web ou mobile. Les deux membres serveur ne sont plus les seuls à pouvoir intervenir sur le back |
| **Schémas Zod = validation + types + OpenAPI** | Un schéma décrit une seule fois sert à valider la requête à l'exécution, à typer le code et à générer l'OpenAPI : le même rôle que Pydantic dans FastAPI |
| **Typage des définitions de workflow** | Les types de nœuds deviennent une union discriminée : un nœud mal formé ne compile pas, et la validation à l'enregistrement utilise le même schéma |
| **E/S asynchrones natives** | Le serveur et le worker passent leur temps à attendre des API tierces (polling des hooks, REActions, OAuth2) : c'est le cas d'usage idéal de Node |
| **SDK des services** | Les services tiers et les fournisseurs de modèles publient presque tous un SDK JavaScript/TypeScript officiel |

Limites à assumer :

| Limite | Atténuation |
|---|---|
| Les types disparaissent à l'exécution | Toute donnée externe (requête, réponse d'un service, sortie d'un modèle) passe par un schéma Zod |
| Chaîne d'approvisionnement npm (beaucoup de dépendances transitives) | Fichier de verrouillage, `pnpm audit` en CI, Dependabot ; nombre de dépendances surveillé |
| Un seul thread pour le calcul | Pas de calcul lourd dans AREA ; le worker est un processus séparé et peut être répliqué |
| FastAPI génère l'OpenAPI « gratuitement » | Fastify le fait aussi, via `@fastify/swagger`, à partir des schémas Zod |

**Verdict : utile**, surtout parce que le serveur, le web et le mobile partagent le langage et les outils (lint, tests, CI). Si l'équipe est nettement plus à l'aise en Python, FastAPI reste une alternative valable : c'est au POC et au sprint planning de trancher.

### 1.3 Pourquoi Fastify (et pas NestJS ou Express)

| Option | Avantages | Inconvénients |
|---|---|---|
| **Fastify** | Léger et rapide ; schémas de validation au cœur du framework ; génération OpenAPI ; injection de requêtes pour tester sans ouvrir de port | Moins structurant : l'organisation en modules est à poser nous-mêmes |
| NestJS | Architecture imposée (modules, injection de dépendances), proche d'Angular ou Spring | Décorateurs et couches en plus, plus long à prendre en main pour deux personnes côté serveur |
| Express | Le plus connu | Ni validation ni OpenAPI intégrées ; typage TypeScript ajouté après coup |

La structure qui manque à Fastify est posée par le monorepo (section 1.6) : la logique métier vit dans un paquet indépendant du framework.

### 1.4 Client web : React

- **React + Vite** en client seul, sans Next.js (les frameworks full-stack sont déconseillés).
- **Builder** : un canvas React Flow (`@xyflow/react`) pour visualiser la chaîne et la condition, plus un **panneau latéral de formulaire** pour éditer chaque nœud et son mapping. Le panneau permet de construire toute la chaîne au clavier, sans souris.
- **Mapping des données** : le champ ne propose que les clés déclarées par les nœuds antérieurs (catalogue, plus les clés de l'instance pour un nœud IA). Le serveur reste l'autorité et revalide à l'enregistrement.
- **Accessibilité** : composants React Aria (focus, rôles ARIA, clavier) ; audit axe-core dans les tests Playwright.
- **Même modèle que le mobile** : React et React Native partagent les composants, les hooks et TanStack Query pour les appels à l'API.

### 1.5 Client mobile : React Native + Expo (Android et iOS)

| Option | Android + iOS | Langage | Décision |
|---|---|---|---|
| **React Native + Expo** | Oui, un seul code | TypeScript | **Retenue** : même langage et même modèle (React) que le web ; modules Expo pour le stockage sécurisé, le navigateur système et les liens vers l'application |
| Flutter | Oui, un seul code | Dart | Très bon candidat, mais ajoute un langage qui n'est partagé ni avec le serveur ni avec le web |
| Kotlin / Compose Multiplatform | Oui | Kotlin | Interface iOS moins mûre ; aucun partage avec le web |
| Natif (Kotlin + Swift) | Deux codes | Deux langages | Double travail, hors de portée pour une personne |
| Capacitor | Oui | TypeScript | WebView : accessibilité TalkBack / VoiceOver et sensation native à prouver |

Besoins du mobile couverts par Expo (connexion via le navigateur système + PKCE) :

| Besoin | Outil Expo | Android | iOS |
|---|---|---|---|
| Ouvrir le navigateur système et revenir dans l'application | `expo-web-browser` (session d'authentification) | Custom Tabs | `ASWebAuthenticationSession` |
| Lien de retour `area://` | Schéma déclaré dans `app.json` | Intent filter | URL scheme |
| Stockage sécurisé des jetons | `expo-secure-store` | Android Keystore | Keychain |
| PKCE (`code_verifier`, `code_challenge`) | `expo-crypto` | idem | idem |
| Deux langues | `expo-localization` + i18next | idem | idem |

Points à vérifier en POC :

- **APK dans Docker sans service cloud** : `expo prebuild` puis `./gradlew assembleRelease` dans une image contenant le JDK et le SDK Android (par exemple `reactnativecommunity/react-native-android`), sans EAS Build.
- **iOS** : un build iOS exige macOS et Xcode, il est donc **impossible dans Docker Compose**. iOS reste un bonus, testé sur un Mac si un membre en a un (simulateur ou appareil). Le code est le même : aucun travail spécifique n'est prévu.
- Le schéma `area://` ne fonctionne pas dans Expo Go : il faut un **development build**.

### 1.6 Organisation du dépôt (monorepo)

```text
apps/
  server/      API Fastify : routes, auth, OpenAPI
  worker/      hooks et exécution des workflows (pg-boss)
  web/         client React
  mobile/      client React Native + Expo
packages/
  engine/      logique métier pure : modèle de workflow, validation, key paths, moteur
  connectors/  un connecteur par service (interface commune)
  ai/          abstraction du fournisseur de modèle (section 2)
  db/          schéma Drizzle et migrations
  api-client/  types et client générés depuis openapi.json (web et mobile)
```

Règles :

- `engine`, `connectors` et `ai` ne dépendent pas de Fastify : la logique métier est testable sans serveur.
- **Les clients n'importent jamais `engine`** : la logique métier reste sur le serveur, comme l'exige le sujet. Ils n'utilisent que `api-client`, généré depuis l'OpenAPI : le contrat reste la seule interface entre les clients et le serveur.

### 1.7 Bibliothèques envisagées

| Domaine | Outil | Rôle |
|---|---|---|
| Serveur | Fastify, `fastify-type-provider-zod`, `@fastify/swagger` | API, validation, génération de l'OpenAPI |
| Serveur | Zod | Schémas partagés (requêtes, définitions de workflow, sorties des modèles) |
| Serveur | Drizzle ORM + drizzle-kit | Accès aux données et migrations |
| Serveur | `openid-client` | OIDC et OAuth2 (PKCE inclus) |
| Serveur | `argon2` | Hachage des mots de passe (Argon2id) |
| Serveur | `node:crypto` (AES-256-GCM) | Chiffrement des identifiants délégués (SEC-CRYPTO), sans dépendance externe |
| Serveur | Vitest, Schemathesis, ESLint (`typescript-eslint`), `tsc --noEmit` | Tests, conformité OpenAPI, lint, typage |
| Worker | pg-boss | Planification et file de tâches dans PostgreSQL |
| Web | React Flow, React Aria Components, react-i18next | Builder, composants accessibles, internationalisation |
| Web | TanStack Query, `openapi-fetch` | Appels typés à l'API |
| Web | Vitest + Testing Library, Playwright + `@axe-core/playwright` | Tests unitaires, tests de bout en bout, audit d'accessibilité |
| Mobile | Expo Router, `expo-secure-store`, `expo-web-browser` | Navigation, stockage sécurisé, flux d'authentification |
| Mobile | i18next + `expo-localization` | Internationalisation |
| Mobile | Jest + React Native Testing Library | Tests d'interface |

### 1.8 Contrat OpenAPI

- Les routes Fastify déclarent leurs schémas Zod ; `@fastify/swagger` génère la description et l'interface navigable (`/docs`).
- `openapi.json` est exporté et versionné dans le dépôt ; la CI échoue s'il diffère de la version servie.
- Schemathesis (indépendant du langage, lancé en conteneur) teste le serveur contre la description.
- `openapi-typescript` génère `packages/api-client` : un changement du contrat **casse la compilation** du web et du mobile au lieu de casser l'application.
- Les réponses d'erreur sont déclarées dans la spec au même titre que les succès.

### 1.9 Décomposition des conteneurs (Docker Compose)

| Conteneur | Rôle | Endpoint / artefact |
|---|---|---|
| `db` | PostgreSQL | Réseau interne uniquement |
| `server` | API Fastify + OpenAPI | _[port]_ (docs sur `/docs`) |
| `worker` | Hooks et exécution des workflows | Aucun port exposé |
| `web` | Client React servi en statique | _[port]_ |
| `mobile-build` | Construit l'APK (Expo prebuild + Gradle) et le dépose dans un volume | `./artifacts/*.apk` |

`server` et `worker` partagent la même image, avec deux commandes de démarrage : les hooks continuent de tourner même si l'API redémarre.

## 2. Question architecturale : isoler le fournisseur de modèle (AI-NODE)

### 2.1 Besoin

| Critère d'AI-NODE | Conséquence pour l'architecture |
|---|---|
| Le nœud IA participe au workflow et aux key paths **ordinaires** | Le moteur ne traite pas le nœud IA à part : il lit des key paths en entrée et publie des clés comme tout autre nœud |
| Abstraction avec une implémentation **réelle** et une **déterministe** ; choix par **configuration** | Une interface, deux implémentations, sélection par variable d'environnement, jamais dans la définition du workflow |
| Exécutions déterministes **reproductibles sans rien envoyer hors de la machine** | L'implémentation déterministe n'a aucun accès réseau |
| Coût borné (quota, timeout, taille), avec **ce que voit l'utilisateur** | Contrôles dans une couche commune, pas dans chaque fournisseur |
| Travail identique répété servi **sans second appel sortant** | Cache indexé par une empreinte de la requête |
| **Dry run** | La requête est construite et affichée, jamais envoyée |
| **Deux cas d'usage** avec formes d'entrée et de sortie déclarées | Chaque cas d'usage déclare son schéma d'entrée et de sortie |
| Clés publiées déclarées **par instance** ; key path vers une clé non déclarée **refusé à l'enregistrement** | La validation lit les clés de l'instance du nœud, pas seulement celles de son type |

**Le vrai problème** : un modèle renvoie du texte libre, dont la forme varie d'un fournisseur à l'autre. Les key paths, eux, exigent des clés **déclarées et stables**. Si la sortie dépend du fournisseur, changer de fournisseur casse les nœuds suivants.

### 2.2 Alternatives considérées

| Option | Principe | Avantages | Inconvénients |
|---|---|---|---|
| **A. SDK du fournisseur dans le nœud** | Le nœud appelle directement l'API d'un fournisseur | Le plus rapide à écrire | **Rejetée** : moteur lié à un fournisseur, pas d'implémentation déterministe, contrôles de coût à réécrire pour chaque fournisseur |
| **B. Abstraction « texte → texte »** | `complete(prompt): string`, une seule clé publiée : `text` | Changer de fournisseur est trivial | **Rejetée** : une seule clé, les nœuds suivants doivent analyser du texte libre ; les clés par instance n'ont plus de sens |
| **C. Abstraction « sortie structurée »** | Le nœud déclare un schéma de sortie, le fournisseur doit le remplir, la sortie est **validée** avant publication | Clés stables quel que soit le fournisseur ; compatible avec les clés par instance | Le fournisseur doit savoir produire une sortie structurée ; la validation peut échouer |
| **D. Bibliothèque multi-fournisseurs comme abstraction** (Vercel AI SDK, LangChain.js) | Utiliser l'interface de la bibliothèque | Plusieurs fournisseurs prêts, sortie structurée | Ni implémentation déterministe, ni quota, ni dry run : il faudrait les ajouter autour ; l'abstraction dépendrait d'une bibliothèque qui évolue vite |

### 2.3 Décision proposée : option C

La définition du workflow décrit **ce que** le nœud doit produire (le schéma) ; la configuration du serveur décide **qui** le produit (le fournisseur). Les key paths ne dépendent que du schéma : **changer de fournisseur ne touche à aucun workflow enregistré**.

Une bibliothèque de l'option D peut être utilisée **à l'intérieur** de l'implémentation réelle, jamais comme interface du moteur.

```text
Moteur de workflow
 └─ Nœud `ai` : résout les key paths d'entrée, publie les clés déclarées
     └─ AiGateway : taille → dry run → cache → quota → timeout → validation de la sortie
         └─ ModelProvider (interface)
             ├─ DeterministicProvider : règles fixes, aucun réseau
             └─ RealProvider : API d'un fournisseur, choisi par configuration
```

Interface (dans `packages/ai`) :

```ts
export interface ModelProvider {
  readonly id: string;     // "deterministic" ou nom du fournisseur réel
  readonly model: string;  // identifiant du modèle, enregistré dans l'étape du run
  generate(req: ModelRequest, signal: AbortSignal): Promise<ModelResponse>;
}

export interface ModelRequest {
  useCase: "classify" | "summarize";
  instructions: string;            // texte fixe du cas d'usage, versionné dans le code
  input: Record<string, string>;   // valeurs résolues depuis les key paths
  outputSchema: JSONSchema;        // clés déclarées par l'instance (Zod → JSON Schema)
  maxOutputTokens: number;
}

export interface ModelResponse {
  output: unknown;                 // jamais publié sans validation
  usage: { inputTokens: number; outputTokens: number };
}
```

Les **instructions** et les **données** restent séparées : le contenu d'un mail n'est jamais concaténé aux instructions. Cela prépare AI-GUARD si elle est ajoutée au Milestone 2.

### 2.4 Clés par instance et validation à l'enregistrement

Exemple de nœud IA dans une définition de workflow :

```json
{
  "id": "node_1",
  "type": "ai",
  "useCase": "classify",
  "inputs": { "text": "{{ trigger.body }}" },
  "outputs": [
    { "key": "category", "type": "enum", "values": ["facture", "support", "autre"] },
    { "key": "confidence", "type": "number" }
  ],
  "next": "node_2"
}
```

Le nœud suivant peut utiliser `{{ node_1.category }}` ; `{{ node_1.resume }}` est refusé à l'enregistrement.

Règles :

1. **Clés disponibles d'un nœud** : pour un nœud ordinaire, celles que son type déclare dans le catalogue ; pour un nœud `ai`, celles de son champ `outputs`. Une seule fonction `availableKeys(node)` sert au moteur, à la validation et, via l'API, à l'affichage dans le builder.
2. **À l'enregistrement** : chaque `{{ nœud.clé }}` doit viser un nœud antérieur et une clé de `availableKeys`, sinon le serveur répond 422 en nommant la référence fautive.
3. **Modifier `outputs`** d'un nœud déjà référencé : l'enregistrement est refusé tant qu'une référence vers une clé supprimée subsiste. Une modification ne peut donc pas casser les nœuds suivants en silence.
4. **À l'exécution** : la sortie du fournisseur est validée contre le schéma Zod construit depuis `outputs`. Si elle ne correspond pas, l'étape passe en `failed` avec le motif `invalid_model_output`, **aucune clé n'est publiée** et le run s'arrête : les nœuds suivants ne s'exécutent pas.
5. Le **cas d'usage** fixe les entrées attendues et propose des sorties par défaut. L'utilisateur peut renommer ou restreindre les clés (par exemple les valeurs de l'énumération), dans les types permis : `string`, `number`, `boolean`, `enum`.

### 2.5 Deux cas d'usage

| Cas d'usage | User story | Entrée | Sortie déclarée | Implémentation déterministe |
|---|---|---|---|---|
| `classify` | « Quand je reçois un mail, je veux qu'il soit rangé automatiquement dans la bonne catégorie, pour ne traiter que les factures. » | `text` | `category` (enum), `confidence` (number) | Règles par mots-clés, `confidence` fixe |
| `summarize` | « Quand une issue GitHub est créée, je veux en recevoir un résumé de deux phrases sur Discord. » | `text` | `summary` (string) | Résumé extractif : les deux premières phrases |

Les règles déterministes donnent un résultat **utile**, pas seulement reproductible : elles servent aussi de contrôle stable pour AI-EVAL.

### 2.6 Contrôle du coût

Tous les contrôles sont dans `AiGateway`, donc identiques pour tous les fournisseurs. Les valeurs sont à confirmer.

| Contrôle | Règle | Ce que voit l'utilisateur |
|---|---|---|
| **Taille** | Entrée de plus de 8 000 caractères : refus **avant** tout appel | Étape `failed` : « Entrée trop longue (12 430 caractères, limite 8 000) » |
| **Quota** | 50 appels sortants par utilisateur et par jour (table `ai_usage`) | Étape `failed` : « Quota IA quotidien atteint (50/50), réinitialisé à minuit UTC » ; compteur visible dans le client web |
| **Timeout** | 15 s par appel (`AbortSignal`) | Étape `failed` : « Le fournisseur n'a pas répondu en 15 s » |
| **Taille de sortie** | `maxOutputTokens` fixé par cas d'usage | Aucun message : la réponse est bornée par le fournisseur |
| **Cache** | Empreinte SHA-256 de (fournisseur, modèle, cas d'usage, version des instructions, entrée, schéma) ; une réponse servie depuis le cache ne consomme pas de quota | Étape `succeeded` marquée « servie depuis le cache » dans l'historique |
| **Dry run** | `POST /workflows/{id}/nodes/{nodeId}/dry-run` avec des données d'exemple : renvoie la requête complète, rien n'est envoyé | Requête affichée dans le builder |

Le cache sert aussi **ENG-RETRY** : rejouer un nœud IA déjà réussi ressert la même sortie, sans second appel ni second coût.

### 2.7 Persistance ajoutée

| Table | Contenu principal | Contraintes importantes |
|---|---|---|
| `ai_cache` | empreinte, sortie (JSONB), fournisseur, modèle, date, expiration | **unique `(empreinte)`** |
| `ai_usage` | user_id, jour, appels, jetons consommés | **unique `(user_id, jour)`**, incrément atomique |
| `run_steps` (étapes d'un run) | ajout de : fournisseur, modèle, `from_cache` | Permet à AI-EVAL d'identifier le modèle évalué |

### 2.8 Pourquoi TypeScript aide ici

- Le schéma Zod construit depuis `outputs` sert trois fois : validation de la définition à l'enregistrement, conversion en JSON Schema envoyé au fournisseur, validation de la sortie à l'exécution. Une seule source, donc pas d'écart possible entre les trois.
- Les types de nœuds forment une union discriminée sur `type` : ajouter `ai` oblige le compilateur à signaler chaque endroit du moteur qui doit le gérer.
- Les SDK des principaux fournisseurs de modèles existent en TypeScript.

### 2.9 Preuves à produire

| Preuve | Ce qu'elle démontre | Quand |
|---|---|---|
| Test : même entrée deux fois avec `DeterministicProvider`, dans un conteneur sans réseau (`network_mode: none`) → sorties identiques | Reproductible, rien ne sort de la machine | Sprint 1 |
| Test : workflow avec `{{ node_1.resume }}`, clé non déclarée → 422 | Validation à l'enregistrement | Sprint 1 |
| Test : suppression d'une clé encore référencée → enregistrement refusé | Une modification ne casse pas les key paths | Sprint 1 |
| Test : même workflow avec `AI_PROVIDER=deterministic`, puis avec un fournisseur réel simulé (serveur HTTP factice) → mêmes clés publiées, condition suivante évaluée | Changer de fournisseur ne casse pas les key paths | Sprint 2 |
| Test : le fournisseur simulé renvoie une sortie invalide → étape `failed`, aucune clé publiée | Validation de la sortie | Sprint 2 |
| Test : même travail lancé deux fois → un seul appel reçu par le serveur factice | Cache | Sprint 2 |
| Démonstration : taille, quota et timeout atteints, avec le message affiché | Coût borné et visible pour l'utilisateur | MVP |
| Démonstration : dry run affiché, aucun appel reçu par le serveur factice | Dry run | MVP |
| Démonstration : `classify` et `summarize` dans de vrais workflows | Deux cas d'usage | Final |

### 2.10 Compromis et conséquences

- **Le fournisseur réel doit produire une sortie structurée** (mode JSON Schema ou appel d'outil). Un fournisseur qui ne le permet pas n'est pas supporté. C'est une contrainte sur le choix du fournisseur, pas un risque à l'exécution, puisque toute sortie est validée.
- **Le builder se complique** : l'éditeur de clés de sortie s'ajoute au mapping. Atténuation : les cas d'usage fournissent des sorties par défaut, et l'édition se limite à renommer et restreindre.
- **Plus de code que l'option A** : gateway, cache, quota, deux implémentations. C'est le prix des critères d'AI-NODE, et ce code sert aussi à AI-EVAL et à ENG-RETRY.
- **Le cache fige une réponse** : pour un même texte, la même sortie est renvoyée jusqu'à expiration. C'est acceptable pour la classification et le résumé ; la durée est documentée.

### 2.11 Endpoints nécessaires côté serveur

| Endpoint (nom provisoire) | Rôle |
|---|---|
| `GET /about.json` | Catalogue, y compris les cas d'usage du nœud `ai` et leurs formes d'entrée et de sortie |
| `POST /workflows`, `PUT /workflows/{id}` | Enregistrement avec validation des key paths, clés par instance comprises |
| `POST /workflows/{id}/nodes/{nodeId}/dry-run` | Renvoie la requête qui serait envoyée, sans l'envoyer |
| `GET /ai/usage` | Quota consommé et restant pour l'utilisateur connecté |

À intégrer dans l'OpenAPI.

### 2.12 Risques et questions ouvertes

| Risque | Atténuation |
|---|---|
| Choix du fournisseur réel : coût, compte, clé d'API | Décision d'équipe consignée dans un ADR ; clé hors dépôt (variable d'environnement) ; implémentation déterministe par défaut en développement et en CI |
| Les données des utilisateurs (mails, issues) partent chez le fournisseur | Documenté dans le catalogue du nœud ; le fournisseur réel ne s'active que par une configuration explicite |
| Le format de `outputs` modifie le modèle de workflow commun | À valider en équipe (moteur, ENG-RETRY) et à consigner dans un ADR avant le Sprint 1 |
| AI-NODE plus difficile que prévu (−5 points avec AI-EVAL) | Difficulté évaluée avant le MVP ; plan B prévu dans la sélection des features |
