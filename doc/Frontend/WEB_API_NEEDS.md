# Besoins du client web envers le serveur

> **Statut : proposition de l'équipe web (Florent, Soha), à valider avec Eric et Ana.** Routes que le web prévoit d'appeler ; le serveur peut en changer les noms, il suffit de nous prévenir. Les décisions internes au serveur sont en section 11. Le contrat final est l'OpenAPI (#164).
>
> **Liste des endpoints du MVP ([#163](https://github.com/eric-faure-dunand/AREA/issues/163)) :** les tableaux des sections 3 à 7 listent aussi les routes que le **mobile** appelle (colonne « Client »). Toutes les routes marquées **MVP** sont décrites dans l'OpenAPI du serveur ([project/backend/openapi.yaml](../../project/backend/openapi.yaml), #164), avec exactement les codes d'erreur listés ici, puis vérifiées par #166.

**Quand** : MVP = nécessaire au 18/12 (hypothèses de [MVP_SCOPE.md](../management/MVP_SCOPE.md)) ; Final = après.

## 1. Demandes générales

| Demande | Raison |
|---|---|
| OpenAPI disponible tôt, même partielle | Le web génère ses types depuis elle |
| Un exemple de réponse par route, erreurs comprises | Serveur factice généré depuis l'OpenAPI (Prism) |
| Relecture web sur toute PR qui change une route utilisée par le web | Adapter le web en même temps |

## 2. Conventions

| Sujet | Proposition |
|---|---|
| Préfixe | `/api` ; `/about.json` à la racine |
| Format | JSON UTF-8 ; dates ISO 8601 UTC |
| Textes | Le serveur renvoie des codes, les clients traduisent ([ACCESSIBILITY_I18N_TASKS.md](tasks/ACCESSIBILITY_I18N_TASKS.md)) ; sauf libellés du catalogue (section 4) |
| Secrets | Aucun jeton tiers, mot de passe ou secret dans les réponses |

Forme d'erreur, identique sur toutes les routes :

```json
{
  "code": "WORKFLOW_INVALID",
  "message": "texte de débogage, jamais affiché",
  "details": [{ "nodeId": "node_4", "field": "params.text", "rule": "REFERENCE_TO_LATER_NODE" }]
}
```

- `code` : liste fermée, déclarée dans l'OpenAPI par route.
- `details` : facultatif ; un élément par champ (formulaire) ou par problème (workflow), tous à la fois si possible.

Statuts traités par le web et le mobile : `400`, `401` (retour à la connexion), `403`, `404`, `409`, `422` (workflow invalide), `5xx`.

Erreurs communes, à décrire dans l'OpenAPI sans être répétées dans chaque tableau : toute route **privée** peut répondre `401 UNAUTHENTICATED` (session absente ou expirée) ; toute route peut répondre `400 VALIDATION_ERROR` si le corps ou les paramètres sont mal formés, et `500 INTERNAL_ERROR`. Les routes publiques sont `POST /api/auth/register`, `/confirm`, `/confirm/resend`, `/login`, `/token`, `GET /api/auth/providers`, `GET /api/auth/oidc/…` et `GET /about.json`.

## 3. Comptes et session

| Route | Client | Envoyé | Réponse | Erreurs | Quand | Tâche |
|---|---|---|---|---|---|---|
| `POST /api/auth/register` | Web, mobile | `{ email, username, password, locale }` | `201 { id, email }` | `400 VALIDATION_ERROR` ; `409 EMAIL_TAKEN` ; `409 USERNAME_TAKEN` | MVP | U12, M6 |
| `POST /api/auth/confirm` | Web | `{ token }` | `204` | `400 TOKEN_INVALID` ; `400 TOKEN_EXPIRED` | MVP | U12 |
| `POST /api/auth/confirm/resend` | Web, mobile | `{ email }` | `202` | — | MVP | U12, M6 |
| `POST /api/auth/login` | Web, mobile | `{ identifier, password }` | `200 { user }` + session (Q1) | `401 INVALID_CREDENTIALS` ; `403 ACCOUNT_NOT_CONFIRMED` | MVP | U12, WC6, M7 |
| `POST /api/auth/token` | Web, mobile | prolongation de session (Q3) | session prolongée | `401 SESSION_EXPIRED` | MVP | WC6, M7 |
| `POST /api/auth/logout` | Web, mobile | — | `204` | — | MVP | U12, M7 |
| `GET /api/me` | Web, mobile | — | `200 { id, email, username, identities: [{ provider }] }` | — | MVP | WC4 |
| `GET /api/auth/providers` | Web, mobile | — | `200 [{ id, name }]` | — | MVP | U12, M8 |
| `GET /api/auth/oidc/{provider}/start?returnTo=…` | Web, mobile | navigation du navigateur | redirection vers le fournisseur, retour sur `/auth/callback` (section 8) | `404 UNKNOWN_PROVIDER` ; échec signalé au retour : `error=OIDC_FAILED` ou `error=ACCOUNT_EXISTS_WITH_EMAIL` | MVP | U12, M8 |
| `POST /api/auth/oidc/exchange` | Mobile | `{ code, codeVerifier }` | `200 { user, tokens }` | `400 CODE_INVALID` ; `400 CODE_EXPIRED` ; `400 PKCE_MISMATCH` | MVP (proposition, Q12) | U11, M8 |
| `GET /api/me/identities` | Web | — | `200 [{ provider, linkedAt }]` | — | MVP | U13 |
| `POST /api/me/identities/{provider}` | Web | `{ returnTo }` | `200 { authorizationUrl }` | `404 UNKNOWN_PROVIDER` ; `409 IDENTITY_ALREADY_LINKED` | MVP | U13 |
| `DELETE /api/me/identities/{provider}` | Web | — | `204` | `404 IDENTITY_NOT_FOUND` ; `409 LAST_LOGIN_METHOD` | MVP | U13 |

`locale` : langue de l'email de confirmation (L11). Besoin web (WC6) : aucun jeton de session lisible par le JavaScript de la page (Q1 à Q3). Besoin mobile (M7) : une session conservée dans le stockage sécurisé du téléphone. Le mécanisme de session des deux clients **n'est pas encore décidé** (Q1, Q3) : les routes `login`, `token` et `logout` sont listées, leur forme exacte dépend de cette décision.

**Connexion OIDC depuis le mobile (M8) :** le mobile ouvre la même route de démarrage dans le navigateur du système, puis revient dans l'application par un lien vers l'application. Proposition, **à valider** (Q12) : le lien de retour porte un code à usage unique, que l'application échange contre ses jetons par `POST /api/auth/oidc/exchange` avec son vérificateur PKCE.

## 4. Catalogue : `GET /about.json`

Public. MVP. Client : web et mobile. Utilisé par WC7, WB3, WB5, WB6, WB7, C11 (web), et par M3 (test de l'adresse du serveur) et M13 (services) côté mobile. Erreurs : seulement les erreurs communes (section 2).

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
            { "name": "text", "type": "text", "required": true, "acceptsReferences": true, "label": { "fr": "Message", "en": "Message" }, "maxLength": 2000 }
          ],
          "publishes": [{ "key": "message_url", "type": "string", "label": { "fr": "Lien du message", "en": "Message link" } }]
        }
      ]
    }
  ]
}
```

| Champ | Usage web |
|---|---|
| `version` | Détecter un changement de format |
| Libellés `{ fr, en }` | Parcours en deux langues sans copie du catalogue dans le web |
| `connection` (`oauth2`, `none`) | Bouton « Connecter » (C11), alerte service non connecté (WB3) |
| `params[].type` | Type de champ : `string`, `text`, `number`, `boolean`, `enum` (+ valeurs), `url`, `email`, `duration` |
| `params[].required`, `default`, `maxLength`, `min`, `max` | Aides de saisie |
| `params[].acceptsReferences` | Afficher « Insérer une donnée » (WB7) |
| `publishes[]` (`key`, `type`, `label`) | Données des nœuds antérieurs (WB7), valeur testée par la condition (WB6) |
| `operators[]` | Opérateurs compatibles avec la valeur testée (WB6) |

## 5. Services de l'utilisateur

| Route | Client | Envoyé | Réponse | Erreurs | Quand | Tâche |
|---|---|---|---|---|---|---|
| `GET /api/services` | Web, mobile | — | `200 [{ serviceId, status, account }]` ; `status` : `connected`, `not_connected`, `reconnect_required`, `not_required` | `401` | MVP | C11, WB3, M13 |
| `POST /api/services/{serviceId}/connect` | Web, mobile | `{ returnTo }` | `200 { authorizationUrl }` (ticket à usage unique, C6) | `404 UNKNOWN_SERVICE` ; `409 CONNECTION_NOT_REQUIRED` (service sans connexion, comme NASA) ; `503 SERVICE_UNAVAILABLE` (connexion non configurée sur le serveur) | MVP | C11, M14 |
| `DELETE /api/services/{serviceId}` | Web | — | `204` | `404 UNKNOWN_SERVICE` | Final | C11 |

Retour après autorisation (C5) : page `returnTo` (section 8, `/services` par défaut), avec `connected={serviceId}` ou `error=ACCESS_DENIED|CONNECTION_FAILED&service={serviceId}`. Depuis le mobile, le retour se fait par le lien `area://services/callback`, avec les mêmes paramètres (M14). Un ticket inconnu ou déjà utilisé ne dit pas quel client l'a demandé : le retour se fait alors sur `/services` du web, avec `CONNECTION_FAILED`.

Au MVP, la connexion d'un service est aussi possible depuis le mobile ; seule la déconnexion (`DELETE`) reste au Final.

## 6. Workflows

### 6.1 Définition

Format retenu par le serveur (modèle de ME2 : [workflowDefinition.ts](../../project/backend/src/workflows/workflowDefinition.ts) ; justification : [C12.md](../RNCP/C12.md)). Il remplace le premier format en graphe de nœuds reliés par `next`. La forme est **imbriquée** : le trigger, la chaîne de réactions, puis au plus une condition dont les deux branches sont des chaînes de réactions. Exemple du workflow du MVP :

```json
{
  "version": 1,
  "trigger": { "id": "trigger", "type": "trigger", "component": "nasa_apod_published", "params": {} },
  "reactions": [],
  "condition": {
    "id": "node_1", "type": "condition",
    "left": "{{ trigger.media_type }}", "operator": "equals", "right": "image",
    "onTrue": [
      { "id": "node_2", "type": "reaction", "component": "discord_send_message", "params": { "text": "🔭 {{ trigger.title }}", "image_url": "{{ trigger.url }}" } }
    ],
    "onFalse": [
      { "id": "node_3", "type": "reaction", "component": "discord_send_message", "params": { "text": "🎬 {{ trigger.title }} {{ trigger.url }}" } }
    ]
  }
}
```

| Champ | Règle |
|---|---|
| `version` | `1` |
| `trigger` | Le nœud de départ, toujours d'identifiant `trigger` |
| `reactions` | Réactions exécutées dans l'ordre avant la condition (toutes, s'il n'y a pas de condition) ; liste éventuellement vide, **sans maximum** |
| `condition` | `null` (clé toujours présente) ou une condition à deux successeurs `onTrue` et `onFalse` : deux listes de réactions, vides possibles, qui terminent le workflow. Une branche ne contient jamais de condition |
| `id` des autres nœuds | `node_N` (`node_1`, `node_2`…), utilisé dans les références `{{ node_N.clé }}` |
| `params` | Valeurs **en texte uniquement**, références `{{ nœud.clé }}` comprises ; un nombre s'écrit en texte (`"30"`) et le connecteur le convertit (réponse à Q7) |
| `operator` | `equals`, `contains`, `greater_than`, `less_than` |

Un champ inconnu (par exemple `next`) est refusé. Le builder en liste d'étapes produit directement cette forme : le trigger, les étapes, puis les deux colonnes de la condition. Contraintes restantes côté builder : identifiants de nœuds stables (Q6).

### 6.2 Routes

| Route | Client | Envoyé | Réponse | Erreurs | Quand | Tâche |
|---|---|---|---|---|---|---|
| `GET /api/workflows` | Web, mobile | — | `200 [{ id, name, enabled, state, pausedReason, triggerComponent, reactionCount, lastRun, updatedAt }]` | `401` | MVP | WC8, M9 |
| `POST /api/workflows` | Web | `{ name, definition }` | `201` + workflow | `400 VALIDATION_ERROR` ; `422 WORKFLOW_INVALID` | MVP | WB8, WB10 |
| `GET /api/workflows/{id}` | Web | — | `200 { id, name, enabled, state, definition, updatedAt }` | `404 WORKFLOW_NOT_FOUND` | MVP | WB2 |
| `PUT /api/workflows/{id}` | Web | `{ name, definition }` | `200` + workflow | `404 WORKFLOW_NOT_FOUND` ; `422 WORKFLOW_INVALID` | MVP | WB8, WC9 |
| `PATCH /api/workflows/{id}` | Web, mobile | `{ enabled }` | `200` + workflow | `404 WORKFLOW_NOT_FOUND` ; `409 SERVICE_NOT_CONNECTED` (Q8) | MVP | WC8, M10 |
| `DELETE /api/workflows/{id}` | Web | — | `204` | `404 WORKFLOW_NOT_FOUND` | MVP | WC8 |
| `POST /api/workflows/validate` | Web | `{ definition }` | `200` | `422 WORKFLOW_INVALID` | MVP | WB8 |

Duplication (WC9) : `GET` puis `POST`, pas de route dédiée.

Livré par le serveur ([#119](https://github.com/eric-faure-dunand/AREA/issues/119)) : `POST /api/workflows` et `GET /api/workflows/{id}`. `name` perd ses espaces de début et de fin, puis compte de 1 à 100 caractères. Un workflow créé est désactivé : `enabled: false`, `state: "inactive"` ; `state` vaut `"active"` une fois activé, et `"paused"` reste à définir (Q5). Le workflow d'un autre compte répond `404 WORKFLOW_NOT_FOUND`, comme un identifiant inconnu.

Livré par le serveur ([#120](https://github.com/eric-faure-dunand/AREA/issues/120)) : `POST /api/workflows/validate` répond `200 { valid: true }`. Cette route et `POST /api/workflows` appliquent les mêmes règles du §6.3 et répondent `422 WORKFLOW_INVALID`, avec tous les problèmes à la fois, sans rien enregistrer. Règles appliquées : `NO_REACTION` et `DUPLICATE_NODE_ID`, puis `UNKNOWN_COMPONENT` et `WRONG_COMPONENT_KIND` depuis le registre des connecteurs ([#123](https://github.com/eric-faure-dunand/AREA/issues/123), CX-1). Les composants déclarés sont ceux du [catalogue](../product/ACTIONS_REACTIONS.md) pour NASA, Discord, GitHub, Google, Instagram et Open-Meteo ([#224](https://github.com/eric-faure-dunand/AREA/issues/224)), sauf `nasa_apod_image_published` et les deux Actions Discord, qui demandent le bot. Les règles des paramètres, des références et des opérateurs arriveront avec ME4.

### 6.3 Erreurs de validation

Avec le format du §6.1, un trigger absent ou en double, une seconde condition, une condition dans une branche, un cycle ou des branches qui se rejoignent **ne peuvent pas s'écrire**. Un JSON qui ne respecte pas cette forme (champ manquant ou inconnu, type de nœud ou opérateur incorrect, paramètre qui n'est pas du texte) est refusé avant toute règle, en `400 VALIDATION_ERROR`, avec le champ fautif (par exemple `condition.onTrue.0.type`). Les règles ci-dessous portent sur le contenu d'une définition de forme correcte, en `422 WORKFLOW_INVALID`.

Par élément de `details` : `nodeId` (absent si global), `field` si un paramètre est en cause, `rule` dans une liste fermée. Codes proposés :

| `rule` | Cas |
|---|---|
| `NO_REACTION` | Aucune réaction |
| `DUPLICATE_NODE_ID` | Deux nœuds avec le même identifiant ; `nodeId` est l'identifiant répété, signalé une fois |
| `UNKNOWN_COMPONENT`, `WRONG_COMPONENT_KIND` | Composant inconnu, Action utilisée comme REAction (ou l'inverse) |
| `PARAM_REQUIRED`, `PARAM_INVALID` | Paramètre manquant ou invalide |
| `REFERENCE_MALFORMED` | Syntaxe `{{ … }}` incorrecte |
| `REFERENCE_UNKNOWN_NODE`, `REFERENCE_TO_LATER_NODE`, `REFERENCE_OTHER_BRANCH` | Nœud inexistant, postérieur ou d'une autre branche |
| `REFERENCE_UNKNOWN_KEY` | Clé non publiée par ce nœud |
| `REFERENCE_NOT_ALLOWED` | Référence dans un paramètre qui n'en accepte pas |
| `OPERATOR_INVALID` | Opérateur incompatible avec les valeurs comparées (un opérateur inconnu est une erreur de forme) |

## 7. Historique des exécutions

Final pour le web (WC10) ; MVP pour le mobile (M11 de [MOBILE_CLIENT_TASKS.md](tasks/MOBILE_CLIENT_TASKS.md)).

| Route | Client | Réponse | Erreurs | Quand |
|---|---|---|---|---|
| `GET /api/workflows/{id}/runs?limit=20&cursor=…` | Mobile (M11) ; web au Final (WC10) | `200 { items: [{ id, status, startedAt, finishedAt }], nextCursor }` ; `status` : `running`, `succeeded`, `failed` | `404 WORKFLOW_NOT_FOUND` | MVP |
| `GET /api/runs/{runId}` | Mobile (M11) ; web au Final (WC10) | `200 { id, workflowId, status, startedAt, finishedAt, steps }` | `404 RUN_NOT_FOUND` | MVP |

`steps[]` : `{ nodeId, status, branch, outputs, error }`
- `status` : `succeeded`, `failed`, `not_reached`
- `branch` : branche suivie par la condition
- `outputs` : données publiées, sans jeton
- `error` : code traduisible (`MISSING_KEY` + nom de la clé, `SERVICE_ERROR`, `SERVICE_RECONNECT_REQUIRED`, `TIMEOUT`)

## 8. Pages web cibles des redirections

| Chemin | Usage | Paramètres lus |
|---|---|---|
| `/confirm` | Lien de l'email de confirmation | `token`, puis `POST /api/auth/confirm` |
| `/auth/callback` | Retour OIDC | `status=ok&returnTo=…` ou `error=…` |
| `/services` (ou `returnTo`) | Retour de connexion d'un service | `connected=…` ou `error=…&service=…` |
| `/settings` (ou `returnTo`) | Retour de liaison d'un fournisseur (MVP, #163) | `linked=…` ou `error=…` |

`returnTo` : toujours un chemin relatif de l'application.

## 9. Déploiement

Le conteneur `web` (nginx, D4, #112) sert le build et transmet `/api/` et `/about.json` au serveur, comme dans le PoC ([nginx.conf](../../poc/frontend/shared/nginx.conf)) : une seule origine pour le navigateur, pas de CORS, CSP stricte. Le mobile appelle le serveur directement.

## 10. Calendrier

Une route décrite dans l'OpenAPI suffit pour commencer (serveur factice).

| Élément | Débloque | Idéalement décrit |
|---|---|---|
| Première OpenAPI + forme des erreurs | WC3 | 07/12 |
| Format de définition de workflow | WB2 | 07/12 |
| Forme du catalogue | WC7, WB3, WB5, WB6, WB7 | 07/12 |
| Compte et session | U12, WC4, WC6 | 09/12 |
| Enregistrement et validation d'un workflow | WB8, WB10 | 11/12 |
| Liste, activation, suppression de workflows ; services de l'utilisateur | WC8, C11 | 14/12 |
| Historique | WC10 | Final |

## 11. Questions au serveur

| # | Question |
|---|---|
| Q1 | Comment le web reçoit-il sa session sans jeton lisible par le JavaScript (cookie `HttpOnly` ou autre) ? Le web doit-il se signaler à la connexion ? |
| Q2 | Si cookie : quelle protection CSRF le web doit-il respecter (en-tête, jeton, autre) ? |
| Q3 | Comment prolonger une session expirée (`POST /api/auth/token` après un `401` ou autre) ? |
| Q4 | Le catalogue peut-il contenir les libellés `{ fr, en }` et les champs de paramètres de la section 4 ? |
| Q5 | État et motif d'un workflow actif quand un de ses services est déconnecté ou à reconnecter ? |
| Q6 | Qui crée les identifiants de nœuds (`node_N`), et restent-ils identiques après enregistrement ? |
| Q7 | Forme des valeurs de paramètres, notamment un nombre contenant une référence ? **Répondue au §6.1** : texte uniquement |
| Q8 | Activation refusée si un service nécessaire n'est pas connecté ? |
| Q9 | ~~Validation appelable sans enregistrer (`POST /api/workflows/validate`) ?~~ **Décidé (#163) : oui, au MVP.** |
| Q10 | Nom du service et port du serveur dans Docker Compose ; autres chemins à transmettre (interface OpenAPI…) ? |
| Q11 | Le proxy du conteneur web pose-t-il problème (adresses de retour Google et Discord, liens vers les pages de la section 8) ? |
| Q12 | Comment le mobile récupère-t-il sa session après la connexion OIDC (route d'échange, code à usage unique, PKCE) ? |

## 12. Répartition web

| Routes | Florent | Soha |
|---|---|---|
| Client généré, erreurs, conteneur web (WC3, D4) | ✔ | |
| Compte, session, OIDC (U12, WC6) | ✔ | |
| `GET /api/me`, navigation (WC4) | | ✔ |
| Catalogue (WC7) | | ✔ |
| Services (C11) | | ✔ |
| Définition et enregistrement d'un workflow, mapping (WB2, WB4, WB7, WB10) | ✔ | |
| Trigger, réactions, condition, erreurs de validation (WB3, WB5, WB6, WB8) | | ✔ |
| Liste, activation, suppression de workflows (WC8) | | ✔ |
| Historique (WC10), fournisseurs liés (U13) | | ✔ |
