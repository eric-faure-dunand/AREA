# Besoins du client web envers le serveur

> **Statut : proposition de l'équipe web (Florent, Soha), à valider avec Eric et Ana.** Routes que le web prévoit d'appeler ; le serveur peut en changer les noms, il suffit de nous prévenir. Les décisions internes au serveur sont en section 11. Le contrat final est l'OpenAPI (#164).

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

Statuts traités par le web : `400`, `401` (retour à la connexion), `403`, `404`, `409`, `422` (workflow invalide), `5xx`.

## 3. Comptes et session

| Route | Envoyé | Réponse | Erreurs | Quand | Tâche |
|---|---|---|---|---|---|
| `POST /api/auth/register` | `{ email, username, password, locale }` | `201 { id, email }` | `400 VALIDATION_ERROR` ; `409 EMAIL_TAKEN` ; `409 USERNAME_TAKEN` | MVP | U12 |
| `POST /api/auth/confirm` | `{ token }` | `204` | `400 TOKEN_INVALID` ; `400 TOKEN_EXPIRED` | MVP | U12 |
| `POST /api/auth/confirm/resend` | `{ email }` | `202` | — | MVP | U12 |
| `POST /api/auth/login` | `{ identifier, password }` | `200 { user }` + session (Q1) | `401 INVALID_CREDENTIALS` ; `403 ACCOUNT_NOT_CONFIRMED` | MVP | U12, WC6 |
| `POST /api/auth/token` | prolongation de session (Q3) | session prolongée | `401 SESSION_EXPIRED` | MVP | WC6 |
| `POST /api/auth/logout` | — | `204` | — | MVP | U12 |
| `GET /api/me` | — | `200 { id, email, username, identities: [{ provider }] }` | `401` | MVP | WC4 |
| `GET /api/auth/providers` | — | `200 [{ id, name }]` | — | MVP | U12 |
| `GET /api/auth/oidc/{provider}/start?returnTo=…` | navigation du navigateur | redirection vers le fournisseur, retour sur `/auth/callback` (section 8) | `OIDC_FAILED` ; `ACCOUNT_EXISTS_WITH_EMAIL` | MVP si OIDC au MVP | U12 |
| `GET /api/me/identities` | — | `200 [{ provider, linkedAt }]` | — | Final | U13 |
| `POST /api/me/identities/{provider}` | `{ returnTo }` | `200 { authorizationUrl }` | `409 IDENTITY_ALREADY_LINKED` | Final | U13 |
| `DELETE /api/me/identities/{provider}` | — | `204` | `409 LAST_LOGIN_METHOD` | Final | U13 |

`locale` : langue de l'email de confirmation (L11). Besoin web (WC6) : aucun jeton de session lisible par le JavaScript de la page (Q1 à Q3).

## 4. Catalogue : `GET /about.json`

Public. MVP. Utilisé par WC7, WB3, WB5, WB6, WB7, C11.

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

| Route | Envoyé | Réponse | Erreurs | Quand | Tâche |
|---|---|---|---|---|---|
| `GET /api/services` | — | `200 [{ serviceId, status, account }]` ; `status` : `connected`, `not_connected`, `reconnect_required`, `not_required` | `401` | MVP | C11, WB3 |
| `POST /api/services/{serviceId}/connect` | `{ returnTo }` | `200 { authorizationUrl }` (ticket à usage unique, C6) | `404 UNKNOWN_SERVICE` | MVP | C11 |
| `DELETE /api/services/{serviceId}` | — | `204` | `404 UNKNOWN_SERVICE` | Final | C11 |

Retour après autorisation : page `returnTo` (section 8), avec le service connecté ou `ACCESS_DENIED` / `CONNECTION_FAILED`.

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

| Route | Envoyé | Réponse | Erreurs | Quand | Tâche |
|---|---|---|---|---|---|
| `GET /api/workflows` | — | `200 [{ id, name, enabled, state, pausedReason, triggerComponent, reactionCount, lastRun, updatedAt }]` | `401` | MVP | WC8 |
| `POST /api/workflows` | `{ name, definition }` | `201` + workflow | `400 VALIDATION_ERROR` ; `422 WORKFLOW_INVALID` | MVP | WB8, WB10 |
| `GET /api/workflows/{id}` | — | `200 { id, name, enabled, state, definition, updatedAt }` | `404 WORKFLOW_NOT_FOUND` | MVP | WB2 |
| `PUT /api/workflows/{id}` | `{ name, definition }` | `200` + workflow | `404` ; `422 WORKFLOW_INVALID` | MVP | WB8, WC9 |
| `PATCH /api/workflows/{id}` | `{ enabled }` | `200` + workflow | `404` ; `409 SERVICE_NOT_CONNECTED` (Q8) | MVP | WC8 |
| `DELETE /api/workflows/{id}` | — | `204` | `404` | MVP | WC8 |
| `POST /api/workflows/validate` | `{ definition }` | `200` | `422 WORKFLOW_INVALID` | Souhaitable (Q9) | WB8 |

Duplication (WC9) : `GET` puis `POST`, pas de route dédiée.

### 6.3 Erreurs de validation

Avec le format du §6.1, un trigger absent ou en double, une seconde condition, une condition dans une branche, un cycle ou des branches qui se rejoignent **ne peuvent pas s'écrire**. Un JSON qui ne respecte pas cette forme (champ manquant ou inconnu, type de nœud ou opérateur incorrect, paramètre qui n'est pas du texte) est refusé avant toute règle, en `400 VALIDATION_ERROR`, avec le champ fautif (par exemple `condition.onTrue.0.type`). Les règles ci-dessous portent sur le contenu d'une définition de forme correcte, en `422 WORKFLOW_INVALID`.

Par élément de `details` : `nodeId` (absent si global), `field` si un paramètre est en cause, `rule` dans une liste fermée. Codes proposés :

| `rule` | Cas |
|---|---|
| `NO_REACTION` | Aucune réaction |
| `UNKNOWN_COMPONENT`, `WRONG_COMPONENT_KIND` | Composant inconnu, Action utilisée comme REAction (ou l'inverse) |
| `PARAM_REQUIRED`, `PARAM_INVALID` | Paramètre manquant ou invalide |
| `REFERENCE_MALFORMED` | Syntaxe `{{ … }}` incorrecte |
| `REFERENCE_UNKNOWN_NODE`, `REFERENCE_TO_LATER_NODE`, `REFERENCE_OTHER_BRANCH` | Nœud inexistant, postérieur ou d'une autre branche |
| `REFERENCE_UNKNOWN_KEY` | Clé non publiée par ce nœud |
| `REFERENCE_NOT_ALLOWED` | Référence dans un paramètre qui n'en accepte pas |
| `OPERATOR_INVALID` | Opérateur incompatible avec les valeurs comparées (un opérateur inconnu est une erreur de forme) |

## 7. Historique des exécutions

Final pour le web (WC10) ; MVP pour le mobile (M11 de [MOBILE_CLIENT_TASKS.md](tasks/MOBILE_CLIENT_TASKS.md)).

| Route | Réponse | Erreurs |
|---|---|---|
| `GET /api/workflows/{id}/runs?limit=20&cursor=…` | `200 { items: [{ id, status, startedAt, finishedAt }], nextCursor }` ; `status` : `running`, `succeeded`, `failed` | `404` |
| `GET /api/runs/{runId}` | `200 { id, workflowId, status, startedAt, finishedAt, steps }` | `404 RUN_NOT_FOUND` |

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
| `/settings` (ou `returnTo`) | Retour de liaison d'un fournisseur (Final) | `linked=…` ou `error=…` |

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
| Q9 | Validation appelable sans enregistrer (`POST /api/workflows/validate`) ? |
| Q10 | Nom du service et port du serveur dans Docker Compose ; autres chemins à transmettre (interface OpenAPI…) ? |
| Q11 | Le proxy du conteneur web pose-t-il problème (adresses de retour Google et Discord, liens vers les pages de la section 8) ? |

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
