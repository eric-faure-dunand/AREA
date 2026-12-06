# Besoins du client web envers le serveur

> **Statut : proposition de l'équipe web (Florent, Soha), à discuter avec Eric et Ana.** Les routes ci-dessous sont celles que le web prévoit d'appeler : elles servent de guide commun. Si le serveur choisit d'autres noms ou d'autres formes, il suffit de nous le dire. Tout ce qui relève du fonctionnement interne du serveur est posé sous forme de **question** (section 11). L'OpenAPI qui en sortira (#164) sera le contrat que le web suivra.

## 1. Pourquoi ce document

Le client web et le serveur sont construits en parallèle. Pour que chacun avance seul, ce document liste ce dont le web a besoin : les routes, les données échangées et les cas d'erreur qu'il doit savoir distinguer.

Ce qui nous permettrait de travailler sans attendre :

| Demande | Pourquoi |
|---|---|
| Une description OpenAPI disponible tôt, même incomplète, puis tenue à jour | Le web génère ses types depuis elle : un changement est détecté à la compilation |
| Si possible, un **exemple** de réponse dans l'OpenAPI, erreurs comprises | Nous générons un serveur factice depuis l'OpenAPI (par exemple avec Prism) et développons avant que la route soit implémentée |
| Être prévenus, ou mis en relecture, quand une route utilisée par le web change | Pour adapter le web en même temps |

De notre côté, nous nous engageons à :

- ne passer que par le client généré depuis l'OpenAPI ;
- ne coder en dur aucun service, Action, REAction ou paramètre : tout vient du catalogue servi par le serveur ;
- laisser la validation qui fait foi au serveur : le web ne fait que des aides de saisie ;
- garder stables les pages web vers lesquelles le serveur redirige (section 8).

La colonne **Quand** indique si le web a besoin de la route pour le MVP (18/12, avec les hypothèses de [MVP_SCOPE.md](../management/MVP_SCOPE.md) : client web présent, workflow créé avec le builder) ou seulement au Final.

## 2. Conventions proposées

| Sujet | Proposition |
|---|---|
| Préfixe | Routes de l'API sous `/api` ; `/about.json` à la racine. Un préfixe commun simplifie le proxy du conteneur web (section 9) |
| Format | JSON en UTF-8 ; dates en ISO 8601 UTC |
| Textes affichés | Le serveur renvoie des **codes** (erreurs, statuts) que les clients traduisent, comme prévu dans [ACCESSIBILITY_I18N_TASKS.md](tasks/ACCESSIBILITY_I18N_TASKS.md) (section 2). Exception : les libellés du catalogue (section 4) |
| Secrets | Aucune réponse lue par le web ne contient de jeton tiers, de mot de passe ou de secret |

### 2.1 Forme des erreurs

Le web a besoin d'une forme **identique sur toutes les routes**, avec un code stable qu'il traduit. Proposition :

```json
{
  "code": "WORKFLOW_INVALID",
  "message": "texte pour le débogage, jamais affiché tel quel",
  "details": [
    { "nodeId": "node_4", "field": "params.text", "rule": "REFERENCE_TO_LATER_NODE" }
  ]
}
```

- `code` : valeur d'une liste connue, déclarée dans l'OpenAPI pour chaque route.
- `details` : facultatif. Un élément par champ pour un formulaire, un élément par problème pour un workflow (section 6.4), si possible tous les problèmes en une fois.

Statuts HTTP que le web sait traiter : `400` (données invalides), `401` (pas de session : retour à la connexion), `403` (action interdite), `404` (introuvable), `409` (conflit), `422` (workflow invalide), `5xx` (erreur du serveur).

## 3. Comptes et session

| Méthode et route | Le web envoie | Le web attend | Codes d'erreur à distinguer | Quand | Tâche web |
|---|---|---|---|---|---|
| `POST /api/auth/register` | `{ email, username, password, locale }` (`locale` : langue de l'interface, pour l'email de confirmation de L11) | `201 { id, email }` | `400 VALIDATION_ERROR` (champ en cause) ; `409 EMAIL_TAKEN` ; `409 USERNAME_TAKEN` | MVP | U12 |
| `POST /api/auth/confirm` | `{ token }` (lu dans le lien de l'email, section 8) | `204` | `400 TOKEN_INVALID` ; `400 TOKEN_EXPIRED` | MVP | U12 |
| `POST /api/auth/confirm/resend` | `{ email }` | `202` | — | MVP | U12 |
| `POST /api/auth/login` | `{ identifier, password }` (`identifier` : email ou nom d'utilisateur) | `200 { user }` et une session ouverte (question 1) | `401 INVALID_CREDENTIALS` ; `403 ACCOUNT_NOT_CONFIRMED` (pour proposer de renvoyer le lien) | MVP | U12, WC6 |
| `POST /api/auth/token` | Demande de prolongation de la session (question 3) | Session prolongée | `401 SESSION_EXPIRED` : retour à la connexion | MVP | WC6 |
| `POST /api/auth/logout` | — | `204` | — | MVP | U12 |
| `GET /api/me` | — | `200 { id, email, username, identities: [{ provider }] }` | `401` (pas de session) | MVP | WC4 |
| `GET /api/auth/providers` | — | `200 [{ id, name }]`, pour afficher « Se connecter avec … » sans coder Google en dur | — | MVP | U12 |
| `GET /api/auth/oidc/{provider}/start?returnTo=/workflows` | Le navigateur est envoyé sur cette adresse | Redirection vers le fournisseur, puis retour sur la page web `/auth/callback` (section 8) | Codes reçus par la page : `OIDC_FAILED` ; `ACCOUNT_EXISTS_WITH_EMAIL` (règle de la section 3 d'[ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md)) | MVP si OIDC est au MVP (Q5 de MVP_SCOPE) | U12 |
| `GET /api/me/identities` | — | `200 [{ provider, linkedAt }]` | — | Final | U13 (Soha) |
| `POST /api/me/identities/{provider}` | `{ returnTo }` | `200 { authorizationUrl }` | `409 IDENTITY_ALREADY_LINKED` | Final | U13 (Soha) |
| `DELETE /api/me/identities/{provider}` | — | `204` | `409 LAST_LOGIN_METHOD` | Final | U13 (Soha) |

`GET /api/auth/oidc/{provider}/callback` est appelée par le fournisseur, jamais par le web : nous n'avons besoin que du retour sur la page `/auth/callback`.

Notre besoin pour la session (tâche WC6) : **aucun jeton de session lisible par le JavaScript de la page**, ni présent dans une adresse ou dans les journaux. La manière d'y arriver est une décision du serveur (questions 1 à 3).

## 4. Catalogue : `GET /about.json`

Route publique, utilisée par WC7, WB3, WB5, WB6, WB7 et C11. **Quand : MVP.** Exemple de la forme dont le web a besoin :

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
            {
              "name": "text",
              "type": "text",
              "required": true,
              "acceptsReferences": true,
              "label": { "fr": "Message", "en": "Message" },
              "maxLength": 2000
            }
          ],
          "publishes": [
            { "key": "message_url", "type": "string", "label": { "fr": "Lien du message", "en": "Message link" } }
          ]
        }
      ]
    }
  ]
}
```

| Information | Pourquoi le web en a besoin |
|---|---|
| `version` | Le sujet demande un schéma versionnable ; le web détecte un changement de format |
| Noms et descriptions `{ fr, en }` | Le parcours « inscription → création d'une AREA » doit exister en deux langues et ces noms s'y affichent. Sans eux, le web devrait garder sa propre traduction de chaque Action, donc une copie du catalogue |
| `connection` (`oauth2` ou `none`) | Afficher « Connecter » ou non (C11), et prévenir dans le builder qu'un service n'est pas connecté (WB3) |
| `params[].type` | Choisir le champ du formulaire : `string`, `text` (plusieurs lignes), `number`, `boolean`, `enum` (avec ses valeurs), `url`, `email`, `duration` |
| `params[].required`, `default`, `maxLength`, `min`, `max` | Aides de saisie avant l'envoi ; le serveur revalide |
| `params[].acceptsReferences` | Proposer ou non « Insérer une donnée » (WB7) |
| `publishes[]` avec `type` et `label` | Lister les données des nœuds antérieurs (WB7) et la valeur testée par la condition (WB6) |
| `operators[]` | Ne proposer que les opérateurs compatibles avec la valeur testée, sans coder la liste dans le web |

## 5. Services de l'utilisateur

| Méthode et route | Le web envoie | Le web attend | Codes d'erreur à distinguer | Quand | Tâche web |
|---|---|---|---|---|---|
| `GET /api/services` | — | `200 [{ serviceId, status, account }]` ; `status` : `connected`, `not_connected`, `reconnect_required` ou `not_required` ; `account` : nom lisible du compte ou du salon, si disponible | `401` | MVP | C11, WB3 |
| `POST /api/services/{serviceId}/connect` | `{ returnTo: "/services" }` | `200 { authorizationUrl }` (avec le ticket à usage unique de C6) ; le web y envoie le navigateur | `404 UNKNOWN_SERVICE` | MVP (Discord) | C11 |
| `DELETE /api/services/{serviceId}` | — | `204` | `404 UNKNOWN_SERVICE` | Final | C11 |

Après l'autorisation chez le fournisseur, le web attend un retour sur sa page `returnTo` (section 8), avec le service connecté ou un code d'erreur (`ACCESS_DENIED`, `CONNECTION_FAILED`).

## 6. Workflows

### 6.1 Format d'une définition

Le format est une décision du moteur (ADR de la tâche ME1). Voici la forme que le builder sait produire, reprise de [PropositionArchi_Soha.md](../architecture/proposals/PropositionArchi_Soha.md) et de [PropositionArchi_Eric.md](../architecture/proposals/PropositionArchi_Eric.md) ; si l'ADR en retient une autre, le builder s'adaptera :

```json
{
  "version": 1,
  "nodes": [
    { "id": "trigger", "type": "trigger", "component": "nasa_apod_published", "params": {}, "next": "node_1" },
    { "id": "node_1", "type": "condition", "left": "{{ trigger.media_type }}", "operator": "equals", "right": "image", "onTrue": "node_2", "onFalse": "node_3" },
    { "id": "node_2", "type": "reaction", "component": "discord_send_message", "params": { "text": "🔭 {{ trigger.title }}" }, "next": null },
    { "id": "node_3", "type": "reaction", "component": "discord_send_message", "params": { "text": "🎬 {{ trigger.title }} {{ trigger.url }}" }, "next": null }
  ]
}
```

Ce dont le builder a besoin, quel que soit le format retenu :

- des identifiants de nœuds **stables** d'un enregistrement à l'autre, puisque les références `{{ node_3.event_url }}` en dépendent (question 6) ;
- pouvoir représenter une branche vide et un nombre de réactions non borné ([WORKFLOWS.md](../product/WORKFLOWS.md)) ;
- savoir sous quelle forme envoyer la valeur d'un paramètre, en particulier un nombre qui contient une référence (question 7).

### 6.2 Routes

| Méthode et route | Le web envoie | Le web attend | Codes d'erreur à distinguer | Quand | Tâche web |
|---|---|---|---|---|---|
| `GET /api/workflows` | — | `200 [{ id, name, enabled, state, pausedReason, triggerComponent, reactionCount, lastRun, updatedAt }]` ; `state` : actif, inactif ou en pause (question 5) | `401` | MVP | WC8 (Soha) |
| `POST /api/workflows` | `{ name, definition }` | `201 { id, name, enabled, definition, … }` | `400 VALIDATION_ERROR` ; `422 WORKFLOW_INVALID` + `details` (section 6.4) | MVP | WB8, WB10 |
| `GET /api/workflows/{id}` | — | `200 { id, name, enabled, state, definition, updatedAt }` | `404 WORKFLOW_NOT_FOUND` | MVP | WB2 |
| `PUT /api/workflows/{id}` | `{ name, definition }` | `200` avec le workflow enregistré | `404` ; `422 WORKFLOW_INVALID` + `details` | MVP | WB8, WC9 |
| `PATCH /api/workflows/{id}` | `{ enabled }` | `200` avec le workflow | `404` ; `409 SERVICE_NOT_CONNECTED` avec les services en cause, si l'activation est refusée dans ce cas (question 8) | MVP | WC8 (Soha) |
| `DELETE /api/workflows/{id}` | — | `204` | `404` | MVP | WC8 (Soha) |
| `POST /api/workflows/validate` | `{ definition }` | `200` si valide | `422 WORKFLOW_INVALID` + `details` | Souhaitable (question 9) | WB8 |

La duplication d'un workflow (WC9) se fait côté web avec `GET` puis `POST` : aucune route n'est nécessaire.

### 6.3 Ce que le builder affiche après l'enregistrement

Le builder montre chaque problème **sur le nœud fautif** (WB8). Il a besoin, pour chaque élément de `details` : du nœud (`nodeId`, ou rien pour un problème global), du paramètre en cause (`field`) quand il y en a un, et d'un code de règle (`rule`) pris dans une liste connue.

### 6.4 Codes de règle proposés

Les cas que le builder aimerait distinguer, parce qu'ils appellent des messages différents. Les noms sont une proposition ; la liste définitive est celle de l'OpenAPI.

| `rule` | Cas |
|---|---|
| `TRIGGER_MISSING`, `MULTIPLE_TRIGGERS` | Trigger absent ou en double |
| `NO_REACTION` | Aucune réaction |
| `MULTIPLE_CONDITIONS`, `NESTED_CONDITION` | Plus d'une condition, ou condition dans une branche |
| `INVALID_STRUCTURE` | Nœud suivant inconnu, cycle, branches qui se rejoignent |
| `UNKNOWN_COMPONENT`, `WRONG_COMPONENT_KIND` | Composant inconnu, ou Action utilisée comme REAction (et inversement) |
| `PARAM_REQUIRED`, `PARAM_INVALID` | Paramètre obligatoire manquant, ou valeur invalide |
| `REFERENCE_MALFORMED` | Syntaxe `{{ … }}` incorrecte |
| `REFERENCE_UNKNOWN_NODE`, `REFERENCE_TO_LATER_NODE`, `REFERENCE_OTHER_BRANCH` | Référence vers un nœud inexistant, postérieur ou d'une autre branche |
| `REFERENCE_UNKNOWN_KEY` | Clé non publiée par le nœud visé |
| `REFERENCE_NOT_ALLOWED` | Donnée insérée dans un paramètre qui n'en accepte pas |
| `OPERATOR_INVALID` | Opérateur inconnu ou incompatible avec la valeur testée |

## 7. Historique des exécutions

Le web en a besoin au **Final** (WC10, Soha) ; le mobile dès le **MVP** (M11 de [MOBILE_CLIENT_TASKS.md](tasks/MOBILE_CLIENT_TASKS.md)).

| Méthode et route | Le web attend | Codes d'erreur | Quand | Tâche web |
|---|---|---|---|---|
| `GET /api/workflows/{id}/runs?limit=20&cursor=…` | `200 { items: [{ id, status, startedAt, finishedAt }], nextCursor }` ; `status` : `running`, `succeeded` ou `failed` | `404` | Final (web), MVP (mobile) | WC10 |
| `GET /api/runs/{runId}` | `200 { id, workflowId, status, startedAt, finishedAt, steps }` | `404 RUN_NOT_FOUND` | Final (web), MVP (mobile) | WC10 |

Chaque élément de `steps` : `{ nodeId, status, branch, outputs, error }` avec :

- `status` : `succeeded`, `failed` ou `not_reached` (nœud non atteint) ;
- `branch` : branche suivie par la condition ;
- `outputs` : les données publiées par l'étape, sans jeton ni secret ;
- `error` : un code traduisible (par exemple `MISSING_KEY` avec le nom de la clé, `SERVICE_ERROR`, `SERVICE_RECONNECT_REQUIRED`, `TIMEOUT`).

## 8. Pages web vers lesquelles le serveur redirige

Ces pages appartiennent au web : nous gardons leurs chemins stables.

| Chemin web | Utilisé pour | Ce que la page lit |
|---|---|---|
| `/confirm` | Lien de l'email de confirmation | `?token=…`, puis appel de `POST /api/auth/confirm` |
| `/auth/callback` | Retour d'une connexion OIDC | `?status=ok&returnTo=…` ou `?error=…` |
| `/services` (ou le `returnTo` envoyé) | Retour de la connexion d'un service | `?connected=…` ou `?error=…&service=…` |
| `/settings` (ou le `returnTo` envoyé) | Retour de la liaison d'un fournisseur (Final) | `?linked=…` ou `?error=…` |

Le `returnTo` envoyé par le web est toujours un chemin relatif de l'application (par exemple `/services`).

Nous proposons que le lien de l'email ouvre la page web `/confirm`, qui appelle ensuite le serveur : la page affiche le résultat dans la langue de l'utilisateur. Si le serveur préfère confirmer sur son propre lien, il nous suffit d'être redirigés vers une page web avec le résultat.

## 9. Déploiement

Côté web (D4, #112), le conteneur `web` (nginx) servira les fichiers statiques **et transmettra au serveur** les requêtes sous `/api/` et `/about.json`, comme dans le PoC ([poc/frontend/shared/nginx.conf](../../poc/frontend/shared/nginx.conf)). Le navigateur ne parle qu'à une seule adresse : le web n'a pas besoin de CORS, et sa politique de sécurité (CSP) reste stricte. Le mobile, lui, appelle directement l'adresse du serveur.

Ce qu'il nous faut savoir pour écrire ce proxy : voir les questions 10 et 11.

## 10. Quand en avons-nous besoin

Il suffit qu'une route soit **décrite dans l'OpenAPI** pour que le web commence avec un serveur factice ; l'implémentation peut arriver plus tard.

| Élément | Débloque côté web | Idéalement décrit |
|---|---|---|
| Première OpenAPI, même partielle, et forme des erreurs | Client généré et gestion des erreurs (WC3) | Début du Sprint 2 (07/12) |
| Format d'une définition de workflow | Modèle du builder (WB2) | Début du Sprint 2 |
| Forme du catalogue | Catalogue et formulaires du builder (WC7, WB3, WB5, WB6, WB7) | Début du Sprint 2 |
| Routes de compte et de session | Écrans de compte et navigation (U12, WC4, WC6) | Milieu du Sprint 2 |
| Enregistrement et validation d'un workflow | Enregistrement depuis le builder (WB8, WB10) | Fin du Sprint 2 |
| Liste, activation et suppression des workflows ; services de l'utilisateur | Tableau de bord et écran des services (WC8, C11) | Début du Sprint 3 (14/12) |
| Historique des exécutions | WC10 | Final pour le web |

Si ces dates ne sont pas réalistes côté serveur, dites-le-nous : nous réorganiserons l'ordre des tâches web.

## 11. Questions au serveur

| # | Question | Pourquoi le web a besoin de la réponse |
|---|---|---|
| 1 | Comment le web reçoit-il sa session sans que le JavaScript puisse lire les jetons (cookie `HttpOnly` ou autre) ? Le mobile, lui, a besoin des jetons. Le web doit-il se signaler d'une façon particulière à la connexion ? | WC6 interdit tout jeton lisible par la page |
| 2 | Si la session passe par un cookie, quelle protection contre les requêtes forgées (CSRF) le web doit-il respecter : en-tête, jeton, autre ? | Le web l'ajoutera dans son module d'accès à l'API |
| 3 | Comment le web prolonge-t-il une session expirée : `POST /api/auth/token` après un `401`, ou autre chose ? | Ne pas déconnecter l'utilisateur pendant qu'il construit un workflow |
| 4 | Le catalogue peut-il donner les noms en français et en anglais, et les informations de paramètres de la section 4 ? | Sinon le web devrait compléter le catalogue lui-même |
| 5 | Que deviennent les workflows actifs quand un service est déconnecté ou passe « à reconnecter » ? Quel état ou motif le web reçoit-il ? | L'afficher dans la liste et dans le builder |
| 6 | Qui crée les identifiants des nœuds (`node_N`) : le web ou le serveur ? Restent-ils identiques après enregistrement ? | Le builder les utilise dès l'ajout d'une réaction pour proposer ses clés aux nœuds suivants |
| 7 | Sous quelle forme envoyer la valeur d'un paramètre, notamment un nombre qui contient une référence ? | Produire exactement ce que le serveur attend |
| 8 | L'activation d'un workflow est-elle refusée si un service nécessaire n'est pas connecté ? | Proposer de connecter les services manquants |
| 9 | La validation peut-elle être appelée sans enregistrer (`POST /api/workflows/validate`) ? | Signaler les erreurs pendant la construction ; sinon seulement à l'enregistrement |
| 10 | Nom du service et port du serveur dans Docker Compose ; autres chemins à transmettre (interface OpenAPI…) | Écrire le proxy du conteneur web |
| 11 | Ce proxy pose-t-il un problème côté serveur, par exemple pour les adresses de retour déclarées chez Google et Discord, ou pour construire les liens vers les pages de la section 8 ? | Choisir l'organisation qui marche pour les deux côtés |

## 12. Organisation de l'équipe web

Cette partie ne concerne que Florent et Soha.

### 12.1 Qui utilise quelles routes

| Routes | Florent | Soha |
|---|---|---|
| Client généré, gestion commune des erreurs, conteneur web (WC3, D4) | ✔ | |
| Compte et session : inscription, confirmation, connexion, OIDC (U12, WC6) | ✔ | |
| `GET /api/me`, navigation et pages protégées (WC4) | | ✔ |
| `GET /about.json` (WC7) | | ✔ |
| Services de l'utilisateur (C11) | | ✔ |
| Définition, structure et enregistrement d'un workflow, mapping des données (WB2, WB4, WB7, WB10) | ✔ | |
| Trigger, réactions, condition, erreurs de validation (WB3, WB5, WB6, WB8) | | ✔ |
| Liste, activation et suppression des workflows (WC8) | | ✔ |
| Historique (WC10), fournisseurs liés au compte (U13) | | ✔ |

### 12.2 Règles communes dans le code web

| Règle | Détail |
|---|---|
| Un seul point d'accès à l'API | Un module `api/` enveloppe le client généré ; aucun appel réseau ailleurs |
| Traductions des codes au même endroit | Les messages des codes d'erreur et de règle sont dans les fichiers de traduction ; un code inconnu affiche un message générique sans casser la page |
| Pas de catalogue dans le code | Les tests utilisent un catalogue d'exemple rangé avec les tests |
| Chemins des pages stables | Ceux de la section 8 ne changent pas sans prévenir l'équipe serveur |
| Changement de l'OpenAPI | Celui ou celle qui régénère le client corrige les erreurs de compilation dans tout le web |
| Relecture croisée | Chaque PR web est relue par l'autre membre de l'équipe web (#168) |
