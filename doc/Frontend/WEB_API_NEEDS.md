# Besoins du client web envers le serveur

> **Statut : proposition de l'équipe web (Florent, Soha), à valider avec Eric et Ana.** Une fois validée, elle est recopiée dans la description OpenAPI du serveur (#164), qui devient le seul contrat. Les noms de routes sont des propositions : ce qui compte, c'est le comportement décrit.

## 1. Objectif et règle de travail

Le client web et le serveur sont construits en parallèle par des personnes différentes. Ce document liste **tout ce dont le client web a besoin** du serveur : routes, formats, erreurs, redirections et configuration. L'objectif est que chaque côté avance seul tant qu'il respecte ce contrat.

| Règle | Conséquence |
|---|---|
| **L'OpenAPI est le contrat** | Le serveur la sert sur `/docs` (interface navigable) et `/openapi.json`, et une copie est versionnée dans le dépôt. Le web génère ses types depuis ce fichier (`openapi-typescript`) : un changement cassant casse la compilation du web, pas l'application |
| **Le web développe contre un serveur factice** | Généré depuis l'OpenAPI avec Prism (`prism mock openapi.json`), sans écrire de faux serveur à la main. Il faut donc un **exemple** (`example`) sur chaque réponse, erreurs comprises |
| **Aucun changement de contrat en silence** | Toute modification d'une route, d'un champ ou d'un code d'erreur passe par une PR qui modifie l'OpenAPI, avec un relecteur de l'équipe web |
| **La logique métier reste sur le serveur** | Le web ne fait que des aides de saisie. La validation qui fait foi (structure du workflow, références de données) est celle du serveur, à l'enregistrement |
| **Rien n'est codé en dur dans le web** | Services, Actions, REActions, paramètres, clés publiées et opérateurs de condition viennent du catalogue servi par le serveur |
| **Le mobile utilise les mêmes routes** | Les différences propres au mobile (jetons au lieu de cookies, retour `area://`) sont signalées dans chaque section ; elles reprennent [PropositionArchi_Hilal.md](../architecture/proposals/PropositionArchi_Hilal.md) |

Chaque route porte une colonne **Quand** : **MVP** si le web en a besoin pour le 18/12, **Final** sinon.

## 2. Conventions communes

| Sujet | Proposition |
|---|---|
| Préfixe | Toutes les routes de l'API sous `/api`. Exceptions : `/about.json`, `/docs` et `/openapi.json` à la racine |
| Format | JSON en UTF-8. Noms de champs en `camelCase`. Les identifiants du catalogue (`discord_send_message`) et les clés publiées (`media_type`) gardent leur forme déclarée |
| Dates | Chaînes ISO 8601 en UTC (`2026-12-14T09:30:00Z`) |
| Identifiants | UUID en chaîne pour les ressources (utilisateur, workflow, exécution) ; `trigger` et `node_N` pour les nœuds d'un workflow |
| Textes affichés | Le serveur renvoie des **codes** (erreurs, statuts) que les clients traduisent ([ACCESSIBILITY_I18N_TASKS.md](tasks/ACCESSIBILITY_I18N_TASKS.md), section 2). Exception : les libellés du catalogue (section 5) |
| Pagination | Seulement pour l'historique : `?limit=20&cursor=…`, réponse `{ "items": [...], "nextCursor": "…" ou null }` |
| Secrets | Aucune réponse ne contient de jeton tiers, de mot de passe, de hash ni de secret de l'application |
| Taille des requêtes | Limite raisonnable côté serveur (par exemple 256 kB) ; dépassement : `413 PAYLOAD_TOO_LARGE` |

### 2.1 Format unique des erreurs

Toutes les erreurs, y compris celles produites par le framework (validation des corps, route inconnue), ont la même forme :

```json
{
  "code": "WORKFLOW_INVALID",
  "message": "texte en anglais pour les journaux et le débogage, jamais affiché tel quel",
  "details": [
    { "nodeId": "node_4", "field": "params.text", "rule": "REFERENCE_TO_LATER_NODE", "reference": "{{ node_5.message_id }}" }
  ]
}
```

- `code` : valeur d'une liste fermée, déclarée dans l'OpenAPI pour chaque route ; c'est la seule chose que le web interprète.
- `details` : facultatif. Pour une erreur de formulaire, un élément par champ (`{ "field": "email", "rule": "EMAIL_INVALID" }`). Pour un workflow, un élément par problème (section 6.4), **tous les problèmes à la fois**, pas seulement le premier.
- NestJS renvoie par défaut `{ statusCode, message, error }` : il faut un filtre d'exceptions global qui produit ce format.

| Statut HTTP | Utilisation |
|---|---|
| `400` | Corps mal formé ou champ invalide (`VALIDATION_ERROR` + `details`) |
| `401` | Pas de session ou session expirée (`UNAUTHENTICATED`) |
| `403` | Action interdite pour cet utilisateur (`FORBIDDEN`, `ACCOUNT_NOT_CONFIRMED`) |
| `404` | Ressource inconnue **ou appartenant à un autre utilisateur** (pour ne pas révéler son existence) |
| `409` | Conflit (`EMAIL_TAKEN`, `SERVICE_NOT_CONNECTED`, `LAST_LOGIN_METHOD`…) |
| `422` | Workflow structurellement invalide (`WORKFLOW_INVALID` + `details`), comme dans [PropositionArchi_Eric.md](../architecture/proposals/PropositionArchi_Eric.md) |
| `5xx` | `INTERNAL_ERROR` ou `SERVICE_UNAVAILABLE`, sans pile d'appels ni détail interne |

## 3. Comptes et session

### 3.1 Session : cookies pour le web, jetons pour le mobile

Le mécanisme serveur reste celui d'[ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md) : un jeton d'accès court (≈ 15 min) et un jeton de rafraîchissement (≈ 30 jours) avec rotation. Seul le **transport** change selon le client :

| | Web | Mobile |
|---|---|---|
| Choix du transport | Champ `client: "web"` dans le corps de la connexion | `client: "mobile"` |
| Jeton d'accès | Cookie `area_access` : `HttpOnly`, `SameSite=Lax`, `Path=/api`, `Secure` hors développement | Corps de la réponse, puis en-tête `Authorization: Bearer …` |
| Jeton de rafraîchissement | Cookie `area_refresh` : `HttpOnly`, `SameSite=Strict`, `Path=/api/auth` | Corps de la réponse, stockage sécurisé du téléphone |
| Jetons dans le corps de la réponse | **Jamais** (sinon le JavaScript de la page pourrait les lire, ce que le cookie `HttpOnly` doit empêcher) | Oui |

Protection contre les requêtes forgées (CSRF), puisque le web s'appuie sur des cookies : le serveur exige l'en-tête `X-AREA-Client: web` sur toute requête qui modifie quelque chose (`POST`, `PUT`, `PATCH`, `DELETE`) authentifiée par cookie. Un formulaire d'un autre site ne peut pas ajouter cet en-tête, et un `fetch` d'un autre site qui l'ajoute déclenche une requête de pré-vérification que le serveur refuse (aucun CORS ouvert, section 9).

Comportement attendu du web (WC4, WC6) : sur un `401`, **un seul** rafraîchissement, puis la requête est rejouée ; si le rafraîchissement échoue, retour à la page de connexion, puis à la page demandée une fois connecté.

### 3.2 Routes

| Méthode et route | Corps envoyé | Réponse | Erreurs | Quand | Tâche web |
|---|---|---|---|---|---|
| `POST /api/auth/register` | `{ email, username, password, locale }` (`locale` : `fr` ou `en`, langue de l'email de confirmation, L11) | `201 { id, email }` | `400 VALIDATION_ERROR` (`EMAIL_INVALID`, `USERNAME_INVALID`, `PASSWORD_TOO_SHORT`) ; `409 EMAIL_TAKEN`, `409 USERNAME_TAKEN` | MVP | U12 |
| `POST /api/auth/confirm` | `{ token }` | `204` | `400 TOKEN_INVALID`, `400 TOKEN_EXPIRED` | MVP | U12 |
| `POST /api/auth/confirm/resend` | `{ email }` | `202`, **toujours** (ne révèle pas si le compte existe) | `400 VALIDATION_ERROR` | MVP | U12 |
| `POST /api/auth/login` | `{ identifier, password, client }` (`identifier` : email ou nom d'utilisateur) | `200 { user }` (+ cookies pour le web, + jetons pour le mobile) | `401 INVALID_CREDENTIALS` (même code que le compte existe ou non) ; `403 ACCOUNT_NOT_CONFIRMED` | MVP | U12, WC6 |
| `POST /api/auth/token` | Web : `{ grantType: "refresh_token" }`, jeton lu dans le cookie. Mobile : `{ grantType: "refresh_token", refreshToken }` ou `{ grantType: "authorization_code", code, codeVerifier }` | Web : `204` + nouveaux cookies. Mobile : `200 { accessToken, refreshToken, expiresIn }` | `401 SESSION_EXPIRED`, `401 REFRESH_TOKEN_REUSED` | MVP | WC6 |
| `POST /api/auth/logout` | — | `204`, cookies effacés, jeton de rafraîchissement révoqué | — | MVP | U12 |
| `GET /api/me` | — | `200 { id, email, username, locale, hasPassword, identities: [{ provider }] }` | `401 UNAUTHENTICATED` | MVP | WC4 (savoir si l'on est connecté au chargement) |
| `GET /api/auth/providers` | — | `200 [{ id: "google", name: "Google" }]` | — | MVP | U12 (bouton « Se connecter avec … » sans fournisseur codé en dur) |
| `GET /api/auth/oidc/{provider}/start?client=web&returnTo=/workflows` | — | `302` vers le fournisseur. `returnTo` : **chemin relatif uniquement** (pas d'URL complète, pour éviter une redirection ouverte) | `404 UNKNOWN_PROVIDER` | MVP (si OIDC au MVP, Q5 de [MVP_SCOPE.md](../management/MVP_SCOPE.md)) | U12 |
| `GET /api/auth/oidc/{provider}/callback` | Appelée par le fournisseur, jamais par le web | `302` vers la page web `/auth/callback` (section 8) avec `?status=ok&returnTo=…` ou `?error=…`, cookies posés en cas de succès | Codes passés à la page : `OIDC_FAILED`, `ACCOUNT_EXISTS_WITH_EMAIL` (règle de la section 3 d'[ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md)) | MVP | U12 |
| `PATCH /api/me` | `{ locale }` | `200 { user }` | `400 VALIDATION_ERROR` | Final | L2 (conserver la langue choisie) |
| `POST /api/me/identities/{provider}` | `{ client: "web", returnTo }` | `200 { authorizationUrl }` (même principe que la connexion d'un service, section 5.2) | `409 IDENTITY_ALREADY_LINKED` | Final | U13 (Soha) |
| `DELETE /api/me/identities/{provider}` | — | `204` | `409 LAST_LOGIN_METHOD` | Final | U13 (Soha) |
| `DELETE /api/me` | — | `204`, session terminée | — | Final | U14 |

Le lien de l'email de confirmation pointe vers **la page web** `/confirm?token=…`, qui appelle `POST /api/auth/confirm`. Un lien `GET` qui confirme directement le compte serait déclenché par les antivirus qui ouvrent les liens des emails, et le web ne pourrait pas afficher le résultat dans la langue de l'utilisateur.

## 4. Catalogue : `GET /about.json`

Route publique (sans session), la même pour le web, le mobile et le moteur. Elle sert à WC7, WB3, WB5, WB6, WB7 et C11, et elle remplace toute liste codée en dur côté client. **Quand : MVP.**

```json
{
  "version": 1,
  "operators": [
    { "id": "equals", "label": { "fr": "est égal à", "en": "equals" }, "types": ["string", "number", "boolean"] },
    { "id": "contains", "label": { "fr": "contient", "en": "contains" }, "types": ["string"] },
    { "id": "greater_than", "label": { "fr": "est supérieur à", "en": "is greater than" }, "types": ["number"] },
    { "id": "less_than", "label": { "fr": "est inférieur à", "en": "is less than" }, "types": ["number"] }
  ],
  "services": [
    {
      "id": "nasa",
      "name": { "fr": "NASA", "en": "NASA" },
      "description": { "fr": "Photo astronomique du jour", "en": "Astronomy picture of the day" },
      "connection": "none",
      "actions": [
        {
          "id": "nasa_apod_published",
          "name": { "fr": "Nouvelle photo du jour", "en": "New picture of the day" },
          "description": { "fr": "…", "en": "…" },
          "params": [],
          "publishes": [
            { "key": "title", "type": "string", "label": { "fr": "Titre", "en": "Title" } },
            { "key": "media_type", "type": "string", "label": { "fr": "Type de média", "en": "Media type" } }
          ]
        }
      ],
      "reactions": []
    },
    {
      "id": "discord",
      "name": { "fr": "Discord", "en": "Discord" },
      "description": { "fr": "…", "en": "…" },
      "connection": "oauth2",
      "actions": [],
      "reactions": [
        {
          "id": "discord_send_message",
          "name": { "fr": "Envoyer un message", "en": "Send a message" },
          "description": { "fr": "…", "en": "…" },
          "params": [
            {
              "name": "text",
              "type": "text",
              "required": true,
              "acceptsReferences": true,
              "label": { "fr": "Message", "en": "Message" },
              "maxLength": 2000
            },
            {
              "name": "image_url",
              "type": "url",
              "required": false,
              "acceptsReferences": true,
              "label": { "fr": "Image (facultative)", "en": "Image (optional)" }
            }
          ],
          "publishes": [{ "key": "message_url", "type": "string", "label": { "fr": "Lien du message", "en": "Message link" } }]
        }
      ]
    }
  ]
}
```

Ce dont le web a besoin dans ce format, et pourquoi :

| Champ | Pourquoi le web en a besoin |
|---|---|
| `version` | Versionner le schéma du catalogue, comme le demande le sujet |
| Libellés `{ fr, en }` | Le parcours « inscription → création d'une AREA » doit exister en deux langues. Les noms des services et des Actions s'y affichent ; s'ils n'existent qu'en une langue, le web devrait les traduire lui-même, donc recopier le catalogue |
| `connection` (`oauth2`, `none`) | Afficher ou non le bouton « Connecter » (C11) et prévenir dans le builder qu'un service n'est pas connecté (WB3) |
| `params[].type` | Choisir le champ de formulaire : `string` (une ligne), `text` (plusieurs lignes), `number`, `boolean`, `url`, `email`, `enum` (avec `values: [{ value, label }]`), `duration` (en minutes) |
| `params[].required`, `default`, `maxLength`, `min`, `max` | Aides de saisie et messages avant l'envoi ; le serveur revalide de toute façon |
| `params[].acceptsReferences` | Proposer ou non « Insérer une donnée » (WB7). Par exemple faux pour le dépôt surveillé d'un trigger |
| `publishes[]` avec `type` et `label` | Lister les données des nœuds antérieurs (WB7) et la valeur testée par la condition (WB6), avec des opérateurs compatibles avec le type |
| `operators[]` | Liste fermée des opérateurs de condition, sans la coder dans le web |

## 5. Services de l'utilisateur

### 5.1 Routes

| Méthode et route | Corps envoyé | Réponse | Erreurs | Quand | Tâche web |
|---|---|---|---|---|---|
| `GET /api/services` | — | `200 [{ serviceId, status, account, connectedAt }]`. `status` : `connected`, `not_connected`, `reconnect_required` ou `not_required`. `account` : nom lisible du compte ou du salon (par exemple `#annonces`), jamais un jeton | `401` | MVP | C11, WB3 |
| `POST /api/services/{serviceId}/connect` | `{ client: "web", returnTo: "/services" }` | `200 { authorizationUrl }`, qui contient le ticket à usage unique (C6) | `404 UNKNOWN_SERVICE` ; `400 SERVICE_HAS_NO_CONNECTION` | MVP (Discord) | C11 |
| `GET /api/services/{serviceId}/callback` | Appelée par le fournisseur, jamais par le web | `302` vers la page web `returnTo` avec `?connected={serviceId}` ou `?error=ACCESS_DENIED&service={serviceId}` | `CONNECTION_FAILED`, `ACCESS_DENIED` passés à la page | MVP | C11 |
| `DELETE /api/services/{serviceId}` | — | `204` | `404 UNKNOWN_SERVICE` | Final | C11 |

### 5.2 Déroulé de la connexion d'un service depuis le web

1. Le web appelle `POST /api/services/discord/connect` (requête authentifiée par cookie).
2. Le serveur répond avec `authorizationUrl`, qui contient un ticket à usage unique.
3. Le web navigue vers cette adresse (`window.location`). L'utilisateur autorise l'accès chez Discord.
4. Discord renvoie vers `/api/services/discord/callback` ; le serveur chiffre et stocke les jetons (SEC-CRYPTO).
5. Le serveur redirige vers `/services?connected=discord` ; le web relit `GET /api/services`.

## 6. Workflows

### 6.1 Format de la définition

Le web envoie et relit ce format. Il reprend les propositions de [PropositionArchi_Soha.md](../architecture/proposals/PropositionArchi_Soha.md) et de [PropositionArchi_Eric.md](../architecture/proposals/PropositionArchi_Eric.md), et doit être figé par l'ADR du moteur (ME1) :

```json
{
  "version": 1,
  "nodes": [
    { "id": "trigger", "type": "trigger", "component": "nasa_apod_published", "params": {}, "next": "node_1" },
    {
      "id": "node_1",
      "type": "condition",
      "left": "{{ trigger.media_type }}",
      "operator": "equals",
      "right": "image",
      "onTrue": "node_2",
      "onFalse": "node_3"
    },
    {
      "id": "node_2",
      "type": "reaction",
      "component": "discord_send_message",
      "params": { "text": "🔭 {{ trigger.title }}", "image_url": "{{ trigger.url }}" },
      "next": null
    },
    {
      "id": "node_3",
      "type": "reaction",
      "component": "discord_send_message",
      "params": { "text": "🎬 Aujourd'hui c'est une vidéo : {{ trigger.title }} {{ trigger.url }}" },
      "next": null
    }
  ]
}
```

| Règle | Pourquoi |
|---|---|
| `next`, `onTrue`, `onFalse` valent l'identifiant du nœud suivant, ou `null` | `null` termine la chaîne ; une branche vide est valide ([WORKFLOWS.md](../product/WORKFLOWS.md)) |
| `component` suffit à identifier le service | Les identifiants du catalogue sont uniques et préfixés par le service |
| Les identifiants de nœuds sont créés par le web (`trigger`, `node_1`, `node_2`…) et **le serveur ne les renumérote jamais** | Les références `{{ node_3.event_url }}` en dépendent ; renuméroter casserait les paramètres |
| Les valeurs de `params` sont des **chaînes**, converties par le serveur selon le type déclaré | Un paramètre numérique peut contenir une référence (`"{{ trigger.pr_number }}"`) ; à confirmer dans le contrat des données (DF1) |
| L'ordre du tableau `nodes` n'a pas de sens | L'ordre d'exécution vient uniquement de `next`, `onTrue` et `onFalse` |
| Pas de maximum de nœuds | Exigence du sujet |

### 6.2 Routes

| Méthode et route | Corps envoyé | Réponse | Erreurs | Quand | Tâche web |
|---|---|---|---|---|---|
| `GET /api/workflows` | — | `200 [{ id, name, enabled, state, pausedReason, triggerComponent, reactionCount, lastRun, updatedAt }]`. `state` : `active`, `inactive` ou `paused` ; `lastRun` : `{ id, status, startedAt }` ou `null` | `401` | MVP | WC8 (Soha) |
| `POST /api/workflows` | `{ name, definition }` | `201 { workflow }` (forme de la ligne suivante) | `400 VALIDATION_ERROR` (nom vide…) ; `422 WORKFLOW_INVALID` + `details` | MVP | WB8, WB10 |
| `GET /api/workflows/{id}` | — | `200 { id, name, enabled, state, pausedReason, definition, revision, createdAt, updatedAt }` | `404 WORKFLOW_NOT_FOUND` | MVP | WB2 |
| `PUT /api/workflows/{id}` | `{ name, definition, revision }` | `200 { workflow }` | `404` ; `409 REVISION_CONFLICT` (modifié ailleurs entre-temps) ; `422 WORKFLOW_INVALID` | MVP (sans `revision`), Final (avec) | WB8, WC9 |
| `PATCH /api/workflows/{id}` | `{ enabled }` | `200 { workflow }` | `404` ; `409 SERVICE_NOT_CONNECTED` avec `details: [{ serviceId }]` | MVP | WC8 (Soha) |
| `DELETE /api/workflows/{id}` | — | `204` | `404` | MVP | WC8 (Soha) |
| `POST /api/workflows/validate` | `{ definition }` | `200 { valid: true }` | `422 WORKFLOW_INVALID` + `details` | Souhaitable au MVP | WB8 (vérifier sans enregistrer) |

La duplication d'un workflow (WC9) se fait côté web avec `GET` puis `POST` : aucune route n'est nécessaire.

### 6.3 Un workflow peut-il être activé sans ses services connectés ?

Proposition : **non**. `PATCH { enabled: true }` répond `409 SERVICE_NOT_CONNECTED` avec la liste des services à connecter, et le web propose de les connecter. Un workflow déjà actif dont un service passe en `reconnect_required` est mis en `paused` avec `pausedReason: "SERVICE_RECONNECT_REQUIRED"` ([SERVICE_SUBSCRIPTION_TASKS.md](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md), section 3).

### 6.4 Codes de validation d'un workflow

Le builder affiche chaque problème **sur le nœud fautif** (WB8). Il a donc besoin, pour chaque élément de `details`, de `nodeId` (ou de son absence pour un problème global), de `field` quand un paramètre est en cause, et d'un `rule` pris dans cette liste fermée :

| `rule` | Cas |
|---|---|
| `TRIGGER_MISSING`, `TRIGGER_NOT_FIRST`, `MULTIPLE_TRIGGERS` | Trigger absent, mal placé ou en double |
| `NO_REACTION` | Aucune réaction |
| `MULTIPLE_CONDITIONS`, `NESTED_CONDITION` | Plus d'une condition, ou condition dans une branche |
| `BRANCHES_MERGE`, `CYCLE`, `UNREACHABLE_NODE`, `UNKNOWN_NEXT_NODE`, `DUPLICATE_NODE_ID` | Structure incohérente |
| `UNKNOWN_COMPONENT`, `WRONG_COMPONENT_KIND` | Composant inconnu, ou Action utilisée comme REAction (et inversement) |
| `PARAM_REQUIRED`, `PARAM_UNKNOWN`, `PARAM_TYPE`, `PARAM_TOO_LONG` | Paramètre manquant, inconnu ou invalide |
| `REFERENCE_MALFORMED` | Syntaxe `{{ … }}` incorrecte |
| `REFERENCE_UNKNOWN_NODE`, `REFERENCE_TO_LATER_NODE`, `REFERENCE_OTHER_BRANCH` | Référence vers un nœud inexistant, postérieur ou d'une autre branche |
| `REFERENCE_UNKNOWN_KEY` | Clé non déclarée par le nœud visé |
| `REFERENCE_NOT_ALLOWED` | Référence dans un paramètre où `acceptsReferences` est faux |
| `OPERATOR_UNKNOWN`, `OPERATOR_TYPE` | Opérateur hors de la liste, ou incompatible avec le type testé |

## 7. Historique des exécutions

Nécessaire au **Final** pour le web (WC10, Soha) mais **dès le MVP pour le mobile** (M11, Hilal) : ces routes sont donc à prévoir au MVP de toute façon.

| Méthode et route | Réponse | Erreurs | Quand | Tâche web |
|---|---|---|---|---|
| `GET /api/workflows/{id}/runs?limit=20&cursor=…` | `200 { items: [{ id, status, startedAt, finishedAt }], nextCursor }`. `status` : `running`, `succeeded`, `failed` | `404` | MVP (mobile), Final (web) | WC10 |
| `GET /api/runs/{runId}` | `200 { id, workflowId, status, startedAt, finishedAt, error, steps }` | `404 RUN_NOT_FOUND` | MVP (mobile), Final (web) | WC10 |

Chaque élément de `steps` : `{ nodeId, component, status, startedAt, finishedAt, outputs, branch, error }`.

- `status` : `succeeded`, `failed` ou `not_reached` (nœud jamais atteint, par exemple sur l'autre branche ou après une erreur).
- `outputs` : les clés publiées par l'étape, et elles seules (aucun jeton).
- `branch` : `true` ou `false` pour la condition, `null` sinon.
- `error` : `{ code, key, message }`, avec `code` parmi `MISSING_KEY` (et `key` renseignée), `SERVICE_ERROR`, `SERVICE_RECONNECT_REQUIRED`, `TIMEOUT`, `INVALID_PARAM`.

## 8. Pages web vers lesquelles le serveur redirige

Le serveur construit ces adresses à partir de sa configuration `WEB_URL` (section 9). Le web s'engage à garder ces chemins stables :

| Chemin web | Utilisé par | Paramètres |
|---|---|---|
| `/confirm` | Lien de l'email de confirmation | `token` |
| `/auth/callback` | Retour de la connexion OIDC | `status=ok&returnTo=…`, ou `error=…` |
| `/services` (ou le `returnTo` envoyé) | Retour de la connexion d'un service | `connected=…`, ou `error=…&service=…` |
| `/settings` (ou le `returnTo` envoyé) | Retour de la liaison d'une identité (Final) | `linked=…`, ou `error=…` |

Le serveur n'accepte en `returnTo` qu'un chemin relatif commençant par `/`, jamais une adresse complète.

## 9. Déploiement et configuration

| Besoin | Proposition |
|---|---|
| Même origine pour le web et l'API | Le conteneur `web` (nginx) sert les fichiers statiques et transmet `/api/`, `/about.json` et `/docs` au conteneur `server`, comme dans le PoC ([poc/frontend/shared/nginx.conf](../../poc/frontend/shared/nginx.conf)). Le navigateur ne parle qu'à une seule origine : **aucun CORS à ouvrir** côté serveur, et la CSP du web peut garder `connect-src 'self'` |
| Le mobile | Appelle directement le port exposé du serveur (adresse configurable) : il n'est pas concerné par le proxy ni par CORS |
| Port du serveur | Fixe et documenté (par exemple `8080`) |
| `WEB_URL` | Variable d'environnement du serveur (par exemple `http://localhost:8081`), pour l'email de confirmation et les redirections de la section 8 |
| Adresses de retour déclarées chez les fournisseurs | `${WEB_URL}/api/auth/oidc/google/callback` et `${WEB_URL}/api/services/{serviceId}/callback` : elles passent par l'origine du web, donc les cookies sont posés au bon endroit |
| En-têtes du proxy | Le serveur fait confiance à `X-Forwarded-Proto` et `X-Forwarded-For` venant du conteneur `web`, pour savoir s'il doit poser des cookies `Secure` et pour journaliser la bonne adresse |
| Développement local du web | Le serveur de développement Vite fait le même proxy vers le serveur réel ou vers le serveur factice Prism |

## 10. Calendrier : ce qu'il faut et quand

| Besoin côté serveur | Débloque côté web | Il faut l'avoir | Responsable prévu |
|---|---|---|---|
| OpenAPI exportée et servie, avec exemples (#107, #165) | WC3 (client généré), serveur factice, tout le reste | **Début du Sprint 2 (07/12)**, même incomplète | Eric |
| Format d'erreur unique (section 2.1) | Gestion commune des erreurs (WC3) | Début du Sprint 2 | Eric |
| Schéma de `about.json` (section 4) | WC7, WB3, WB5, WB6, WB7 (Soha et Florent) | Début du Sprint 2 (le schéma), Sprint 3 (le contenu réel) | Ana, Hilal (CX-2) |
| Inscription, confirmation, connexion, session, `GET /api/me` | U12, WC4, WC6 | Milieu du Sprint 2 | Eric, Ana (U4 à U8) |
| OIDC Google | Bouton « Se connecter avec Google » | Fin du Sprint 2 | Eric (U9 à U11) |
| Format de la définition (section 6.1) figé dans l'ADR du moteur | WB2 (modèle côté web) | **Début du Sprint 2** | Eric, Ana (ME1, ME2) |
| Enregistrement et validation des workflows, codes de la section 6.4 | WB8, WB10 | Début du Sprint 3 (14/12) | Eric (ME3 à ME5) |
| Liste, activation, suppression des workflows | WC8 | Sprint 3 | Ana |
| Services : liste, connexion Discord | C11 | Sprint 3 | Ana, Eric (C5 à C9) |
| Historique des exécutions | WC10 (Final), M11 (mobile, MVP) | Sprint 3 | Ana (ME7) |

Tant qu'une route n'existe pas, le web travaille contre le serveur factice généré depuis l'OpenAPI : ce qui compte pour démarrer, c'est que **la route soit décrite**, pas qu'elle soit implémentée.

## 11. Questions à trancher avec Eric et Ana

| # | Question | Proposition de l'équipe web |
|---|---|---|
| 1 | Cookies `HttpOnly` pour le web et jetons dans le corps pour le mobile, choisis par le champ `client` | Oui (section 3.1) |
| 2 | En-tête `X-AREA-Client: web` exigé sur les requêtes qui modifient quelque chose | Oui, contre les requêtes forgées |
| 3 | Libellés du catalogue en `{ fr, en }` | Oui, sinon le web devrait recopier le catalogue pour le traduire |
| 4 | Valeurs de `params` toujours en chaînes | Oui, à confirmer dans DF1 |
| 5 | Activer un workflow dont un service n'est pas connecté | Refusé avec `409 SERVICE_NOT_CONNECTED` (section 6.3) |
| 6 | Déconnecter un service utilisé par des workflows actifs | Accepté ; les workflows concernés passent en `paused` avec `pausedReason: "SERVICE_DISCONNECTED"` |
| 7 | `revision` pour détecter une modification concurrente | Au Final seulement |
| 8 | Route `POST /api/workflows/validate` | Souhaitable au MVP ; sinon le builder ne voit les erreurs qu'à l'enregistrement |
| 9 | Préfixe `/api`, proxy par le conteneur `web`, variable `WEB_URL` | Oui (section 9) |
| 10 | Exemples dans l'OpenAPI pour le serveur factice Prism | Oui, sur chaque réponse |

## 12. Organisation de l'équipe web

Florent et Soha suivent les mêmes règles pour que leurs parties s'assemblent sans se marcher dessus.

### 12.1 Qui consomme quoi

| Groupe de routes | Florent | Soha |
|---|---|---|
| Client généré, gestion commune des erreurs, proxy (WC3, D4) | ✔ | |
| Inscription, confirmation, connexion, OIDC, session (U12, WC6) | ✔ | |
| Navigation et routes protégées, `GET /api/me` (WC4) | | ✔ |
| Catalogue `about.json` (WC7) | | ✔ |
| Services de l'utilisateur (C11) | | ✔ |
| Définition et enregistrement d'un workflow (WB2, WB4, WB7, WB10) | ✔ | |
| Trigger, réaction, condition, erreurs de validation (WB3, WB5, WB6, WB8) | | ✔ |
| Liste, activation, suppression des workflows (WC8) | | ✔ |
| Historique (WC10), paramètres du compte (U13) | | ✔ |

### 12.2 Règles communes dans le code web

| Règle | Détail |
|---|---|
| Un seul point d'accès à l'API | Un module `api/` qui enveloppe le client généré ; aucun `fetch` ailleurs dans le code |
| Un seul endroit pour la traduction des codes | Les messages des codes d'erreur et des `rule` de validation sont dans les fichiers de traduction (`errors.*`, `validation.*`) ; un code inconnu affiche un message générique et ne fait pas planter la page |
| Aucune donnée du catalogue dans le code | Les tests utilisent un `about.json` d'exemple, rangé dans les fixtures de test |
| Pages et chemins stables | Ceux de la section 8 ne changent pas sans prévenir l'équipe serveur |
| Changement de contrat | Quand l'OpenAPI change, celui ou celle qui régénère le client corrige les erreurs de compilation dans toute l'application, pas seulement dans sa partie |
| Relecture croisée | Chaque PR web est relue par l'autre membre de l'équipe web (#168) |
