# Serveur AREA

Serveur d'application d'AREA : Node.js 22, TypeScript et NestJS (choix justifié dans [BACKEND_SELECTION.md](../../doc/Backend/selection/BACKEND_SELECTION.md)).

Pour l'instant, il contient :

- la route `GET /health`, qui montre que le serveur répond : `200 {"status":"ok"}` ;
- le modèle de définition d'un workflow et ses DTO de frontière (`src/workflows/`), sans route d'API pour l'instant. Le format est décrit dans [WEB_API_NEEDS.md §6.1](../../doc/Frontend/WEB_API_NEEDS.md#61-définition), et le choix de la structure est justifié dans [C12.md](../../doc/RNCP/C12.md).

## Conteneur

L'image se construit depuis ce dossier, sans étape manuelle ([Dockerfile](Dockerfile)) :

```bash
docker build -t area-backend project/backend
docker run --rm -p 3000:3000 area-backend
curl localhost:3000/health
```

| Élément       | Valeur                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------- |
| Image de base | `node:22-alpine` (image officielle)                                                                       |
| Construction  | En deux étapes : compilation TypeScript, puis image d'exécution avec les seules dépendances de production |
| Utilisateur   | `node` (non-root)                                                                                         |
| Port          | `3000` par défaut, remplacé par la variable d'environnement `PORT`                                        |
| Arrêt         | `docker stop` arrête le serveur proprement (SIGTERM géré, code de sortie 0)                               |

Aucun secret n'est copié dans l'image : la configuration passe par les variables d'environnement au lancement.

## Développement local

Avec Node.js 22 et npm, depuis `project/backend` :

| Action                                      | Commande                            |
| ------------------------------------------- | ----------------------------------- |
| Installer les dépendances                   | `npm ci`                            |
| Compiler                                    | `npm run build`                     |
| Lancer le serveur                           | `npm start` (après `npm run build`) |
| Lancer les tests unitaires et fonctionnels  | `npm test`                          |
| Vérifier le code (ESLint)                   | `npm run lint`                      |
| Vérifier le formatage (Prettier)            | `npm run format:check`              |
| Formater le code                            | `npm run format`                    |
| Tester le conteneur (Docker et curl requis) | `./test/testContainer.sh`           |

`npm test` compile le projet et lance les fichiers `test/**/*.spec.ts` avec le lanceur de tests intégré à Node.js (`node:test`). Jest ne peut pas charger NestJS 12 sur Node.js 22 ([BACKEND_POC.md](../../doc/Backend/selection/BACKEND_POC.md)).

`npm run lint` applique les règles de [CODING_STANDARDS.md](../../doc/quality/CODING_STANDARDS.md). Elles sont écrites une seule fois dans [`../eslintTeamRules.mjs`](../eslintTeamRules.mjs), et [`eslint.config.mjs`](eslint.config.mjs) y ajoute les réglages propres à NestJS et aux tests. Une erreur fait échouer la commande ; un avertissement (taille, CC-2) est seulement signalé.

`test/testContainer.sh` construit l'image et lance le conteneur. Il vérifie ensuite que `GET /health` répond, que le processus ne tourne pas sous root et que `docker stop` arrête le serveur proprement. Le port publié sur l'hôte se change avec `HOST_PORT` (3000 par défaut).

## Persistance

Le serveur utilise Drizzle ORM avec le pilote PostgreSQL `pg`.
[L'ADR-001](../../doc/architecture/decisions/ADR-001-drizzle-persistence.md)
documente ce choix. La configuration de Drizzle Kit
(`drizzle.config.ts`) pointe vers `db/schema.ts` pour le schéma et
`db/migrations/` pour les migrations versionnées. La première migration
crée les comptes et les identités externes.

`users.locale` stocke la préférence linguistique du compte (`fr` ou `en`).
La colonne accepte `NULL` et n'a pas de valeur par défaut. Les comptes déjà
présents lors de la migration et les comptes OIDC sans préférence peuvent
donc rester sans langue. L'inscription locale U4 renseignera la préférence
transmise par le client pour les emails de confirmation U5.

Depuis `project/backend`, Drizzle Kit génère les migrations avec
`npx drizzle-kit generate` sans connexion à PostgreSQL. Pour appliquer
les migrations avec `npx drizzle-kit migrate`, fournir la chaîne de
connexion PostgreSQL dans la variable d'environnement `DATABASE_URL`.

Les modules NestJS qui accèdent à la base importent `DatabaseModule` et
injectent `DatabaseService`. La propriété `db` fournit le client Drizzle
typé avec le schéma commun. Tous ces modules partagent le pool de l'instance
du serveur, fermé à l'arrêt de NestJS.

- Sans `DATABASE_URL`, le serveur démarre et `GET /health` répond normalement.
  Une opération qui demande le client Drizzle reçoit une erreur de configuration.
- Une URL non vide et invalide empêche le démarrage. Le message indique la
  variable en cause sans afficher sa valeur.
- Si l'URL est valide mais que PostgreSQL est indisponible, le serveur démarre
  et `GET /health` répond normalement. Le pool ouvre la connexion à la première
  requête. Celle-ci échoue si la connexion ne peut pas être établie, avec un
  délai d'acquisition maximal de cinq secondes. Les modules métier traitent
  ces erreurs avant de produire une réponse HTTP.

Dans Docker Compose, le service `migrate` (étape `migrate` du
[Dockerfile](Dockerfile)) applique les migrations avant le démarrage du
serveur, qui reçoit `DATABASE_URL` : voir [project/database](../database/README.md).

### Tests d'intégration PostgreSQL

Depuis `project/backend`, après `npm ci`, lancer la suite avec un
utilisateur non-root et les binaires PostgreSQL 16 disponibles :

```bash
sh test/db/testPostgres.sh
```

Le script cherche les binaires dans `/usr/lib/postgresql/16/bin` par défaut.
Définir `PG_BIN_DIR` si `postgres`, `initdb` et `pg_ctl` sont installés
ailleurs. La suite démarre une instance vide sur un socket Unix privé, applique
la migration avec Drizzle Kit et vérifie les contraintes. Elle teste aussi
les requêtes via le fournisseur partagé, l'indisponibilité de la base et la
fermeture du pool. Le script arrête l'instance et supprime son répertoire
temporaire à la sortie.

### Persistance des connexions aux services

La migration [0003](db/migrations/0003_service_connections.sql) crée
`service_connections`. Le [schéma Drizzle](db/schema.ts) regroupe les champs
suivants.

| Champ PostgreSQL                                                             | Rôle                                                                                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `id`                                                                         | Clé primaire UUID générée par PostgreSQL.                                                   |
| `user_id`, `service_id`                                                      | Compte AREA et identifiant du service dans le catalogue. Le couple est unique.              |
| `access_token_encrypted`, `refresh_token_encrypted`, `webhook_url_encrypted` | Valeurs chiffrées opaques. Chaque colonne de type `text` peut être nulle.                   |
| `scopes`                                                                     | Tableau de textes des portées accordées, obligatoire, éventuellement vide.                  |
| `expires_at`, `account`                                                      | Expiration avec fuseau horaire et libellé affichable du compte. Tous deux sont facultatifs. |
| `status`                                                                     | `connected` ou `reconnect_required`, obligatoire.                                           |
| `created_at`, `updated_at`                                                   | Horodatages avec fuseau horaire, initialisés par PostgreSQL.                                |

Les contraintes `pk_service_connections`, `uq_service_connections_user_service`
et `fk_service_connections_user_id` garantissent l’identité de la ligne,
l’unicité du couple et le rattachement obligatoire à `users.id`. La suppression
du compte supprime ses connexions en cascade. `service_id` désigne le service
du catalogue applicatif.

`ck_service_connections_status` vérifie les deux statuts persistés.
`ck_service_connections_connected_credentials` exige au moins une des trois
valeurs de credential non nulle et non vide pour `connected`.
`reconnect_required` est possible sans credential. Cette vérification porte
sur la cohérence de la ligne. Le format chiffré et le refus d’une valeur
altérée relèvent de C8 (section suivante).

#### Interface de remplacement

Un module consommateur importe `ServiceConnectionsModule` et injecte
`ServiceConnectionsService`. Le service utilise le `DatabaseService`
partagé. Exemple fictif depuis un dossier voisin de `src/serviceConnections`.

```ts
import { Injectable, Module } from "@nestjs/common";
import { ServiceConnectionsModule } from "../serviceConnections/serviceConnections.module";
import { ServiceConnectionsService } from "../serviceConnections/serviceConnections.service";

@Injectable()
class ExampleConnector {
  constructor(private readonly connections: ServiceConnectionsService) {}

  saveExampleConnection(): Promise<{ id: string }> {
    return this.connections.replace({
      userId: "c0a8012e-7f3b-4c1e-9d2a-5b6e7f8a9b0c",
      serviceId: "discord",
      credentials: {
        webhookUrl: "https://discord.example.test/api/webhooks/factice",
      },
      scopes: ["webhook.incoming"],
      status: "connected",
      account: "Salon de test",
    });
  }
}

@Module({
  imports: [ServiceConnectionsModule],
  providers: [ExampleConnector],
})
export class ExampleConnectorModule {}
```

Le compte fictif devrait exister en base pour exécuter cet exemple.
L’appelant fournit les credentials en clair : `replace()` les chiffre avant
l’écriture et aucune autre partie du serveur ne manipule la forme chiffrée.
Une valeur vide ou absente est enregistrée à `NULL`. Le résultat contient
uniquement `id`. Une erreur de persistance renvoie `INTERNAL_ERROR` sans
exposer les valeurs ni les détails PostgreSQL.

Au premier appel, `replace()` crée la ligne. À la reconnexion, il conserve
`id` et `created_at`, met `updated_at` à l’heure PostgreSQL et remplace
l’ensemble des credentials et métadonnées. Tout credential optionnel omis,
ainsi que `expiresAt` ou `account` omis, devient `NULL`. L’appelant fournit
les portées et le statut à chaque écriture. Les choix et les responsabilités
sont détaillés dans [l’architecture](../../doc/architecture/ARCHITECTURE.md#persistance-des-connexions-déléguées).

#### Chiffrement des credentials (C8)

`ServiceConnectionsService` est le seul accès à `service_connections`. Il
chiffre dans `replace()` et déchiffre dans `find(userId, serviceId)`, qui
renvoie `null` sans connexion, sinon le statut et les credentials en clair.
Le chiffrement est décrit dans
[ADR-006](../../doc/architecture/decisions/ADR-006-chiffrement-des-jetons.md)
et implémenté dans [src/credentialEncryption](src/credentialEncryption).

| Variable                      | Rôle                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `TOKEN_ENCRYPTION_KEYS`       | Liste `identifiant:clé` séparée par des virgules. Chaque clé fait 32 octets aléatoires en base64url canonique sans padding (43 caractères). |
| `TOKEN_ENCRYPTION_ACTIVE_KEY` | Identifiant de la clé qui chiffre les nouvelles valeurs. Les autres clés de la liste servent seulement à relire les valeurs déjà chiffrées. |

Les deux variables sont fournies hors du dépôt, comme `SESSION_SIGNING_KEY`.
Sans clé valide, toute écriture ou lecture de credential renvoie
`INTERNAL_ERROR` sans toucher à la base. Pour générer une clé :

```sh
node -e 'process.stdout.write("k1:" + require("node:crypto").randomBytes(32).toString("base64url"))'
```

Chaque valeur est stockée sous la forme
`v1:<identifiant de clé>:<nonce>:<chiffré>:<tag>`. Les données associées lient
le chiffré à son compte, à son service et à sa colonne : une valeur recopiée
vers une autre ligne ou une autre colonne est refusée. Si une valeur ne se
déchiffre pas, `find()` passe la connexion à `reconnect_required` et lève
`CredentialDecryptionError`, sans valeur ni chiffré dans le message.

Pour changer de clé :

1. Dans `.env`, ajouter la nouvelle clé à `TOKEN_ENCRYPTION_KEYS` sans retirer
   l’ancienne, et la déclarer dans `TOKEN_ENCRYPTION_ACTIVE_KEY`.
2. Redémarrer le serveur : `docker compose up -d server`. Les nouvelles valeurs
   utilisent la nouvelle clé, les anciennes restent lisibles.
3. Rechiffrer les anciennes valeurs :
   `docker compose run --rm --no-deps server npm run credentials:rotate`.
4. Si la commande réussit, retirer l’ancienne clé de `TOKEN_ENCRYPTION_KEYS`
   et redémarrer le serveur.

La commande affiche le nombre de connexions rechiffrées, déjà à jour et
illisibles. Chaque connexion est traitée dans sa propre transaction : la
commande peut être relancée après une interruption. Elle ne modifie pas une
connexion illisible (clé absente ou valeur altérée) et se termine alors en
erreur : garder l’ancienne clé et chercher la cause avant de la retirer.

`sh test/testSecCrypto.sh`, depuis la racine, montre le dump avant et après
chiffrement, le refus d’une valeur altérée et une rotation complète.

Sur PostgreSQL 16, les tests de `serviceConnections.integration.ts` vérifient
qu’aucun credential n’apparaît en clair dans `SELECT * FROM
service_connections` et qu’un octet modifié en base est refusé, avec passage
à `reconnect_required`.

#### Vérifications C4

Sur `56edee3`, `npm test` a réussi **104 tests** et
`sh test/db/testPostgres.sh` **56 tests** sur PostgreSQL 16 isolé. Les tests C4
couvrent la création, le remplacement, les contraintes et la cascade, la
conservation de l’identifiant et des données U3 à U5, l’effacement des anciennes
valeurs, la concurrence et l’isolation entre comptes et services. La
réapplication de la migration a conservé les données et le journal Drizzle.
Les tests de persistance utilisent des credentials fictifs.

### Liste des services et état de connexion (C7 et C10)

`GET /api/services` est une route privée protégée par le garde U8.
Le client envoie le cookie `area_session` ou un Bearer dans
`Authorization`. Le serveur détermine le compte à partir de la session
active. Un refresh seul ne suffit pas. La réponse `200` porte
`Cache-Control: no-store` et contient un tableau de
`{ serviceId, status, account }` conforme à l'[OpenAPI](openapi.yaml).

| Statut               | Signification                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------- |
| `connected`          | Une connexion est enregistrée. `account` contient son libellé s'il existe, sinon `null`. |
| `not_connected`      | Le service exige OAuth2 et le compte n'a aucune ligne pour ce service.                   |
| `reconnect_required` | La connexion enregistrée demande une nouvelle autorisation.                              |
| `not_required`       | Le service ne demande aucune autorisation de l'utilisateur.                              |

Pour les trois derniers statuts, `account` vaut `null`. Une preuve absente,
invalide, expirée ou révoquée donne `401 UNAUTHENTICATED`. Un mélange de
transports donne `400 VALIDATION_ERROR` et un échec technique
`500 INTERNAL_ERROR`.

La liste repose provisoirement sur les [métadonnées C2](src/serviceAuthorization/serviceAuthorization.ts)
pour les six identifiants. `listByUser()` lit uniquement `serviceId`,
`status` et `account` en une requête filtrée par compte. La consultation
ne déchiffre aucun credential, ne modifie aucun statut et ne contacte
aucun fournisseur. Le statut enregistré ne garantit donc pas que
l'autorisation est encore utilisable.

NASA (`nasa`) et Open-Meteo (`weather`) renvoient `not_required` même
sur un compte sans connexion. La liste ne nécessite aucune clé NASA.
L'appel à NASA par le futur connecteur utilisera une clé du serveur.
Open-Meteo ne requiert aucune clé. Depuis la racine, `sh test/testLoginStack.sh`
contrôle ces statuts sans clé de chiffrement et vérifie que la table
`service_connections` reste vide avant et après la lecture.

Le [plan des connexions](../../doc/Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md)
et le [plan des connecteurs](../../doc/Backend/tasks/CONNECTOR.md) précisent
le travail restant.

- **C7** — Aligner les identifiants sur le registre CX-1 et le catalogue
  `/about.json` de CX-2. Raccorder `POST /api/services/{serviceId}/connect`
  à `ServiceOAuthService.start` (C5 et C6, section suivante). La déconnexion reste à coordonner
  avec C16. Le [contrat client](../../doc/Frontend/WEB_API_NEEDS.md#5-services-de-lutilisateur)
  la prévoit au Final et l'OpenAPI serveur ne décrit pas encore ce `DELETE`.
- **C10** — Vérifier l'exécution d'un workflow avec chacun des deux
  services sans connexion préalable, une fois les connecteurs et le
  moteur disponibles. La disponibilité opérationnelle des connecteurs
  reste à vérifier lors de ces essais.

### Connexion d'un service par OAuth2 (C5, C6, #122)

Le module [serviceOAuth](src/serviceOAuth) relie un compte AREA à un
service OAuth2 (code d'autorisation, RFC 6749, avec PKCE S256 si le
fournisseur l'accepte). Il ne chiffre rien lui-même : il appelle
`ServiceConnectionsService.replace()` (C8).

1. **Démarrage (C6).** `ServiceOAuthService.start()` reçoit le compte, le
   service, le client (`web` ou `mobile`) et `returnTo`. La route `connect`
   de C7 l'appellera. Il crée un `state` aléatoire de 32 octets, le ticket à
   usage unique, et renvoie `{ authorizationUrl }`.
2. **Retour (C5).** `GET /api/services/{serviceId}/callback` est public : le
   `state` désigne la demande et son compte. La demande est supprimée à la
   lecture, puis le code est échangé contre les jetons, qui sont enregistrés
   en `connected`. La réponse est une redirection `302` avec
   `Cache-Control: no-store` et `Referrer-Policy: no-referrer`.

| Cas                                                                  | Réponse                                                                                                                                       |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Service absent de C2                                                 | `404 UNKNOWN_SERVICE` au démarrage                                                                                                            |
| Service sans connexion (`nasa`, `weather`)                           | `409 CONNECTION_NOT_REQUIRED` au démarrage                                                                                                    |
| Fournisseur non déclaré, identifiants ou `SERVER_PUBLIC_URL` absents | `503 SERVICE_UNAVAILABLE` au démarrage                                                                                                        |
| `returnTo` hors de l'application (`//…`, `https://…`)                | `400 VALIDATION_ERROR` au démarrage                                                                                                           |
| Connexion réussie                                                    | web : `WEB_ORIGIN` + `returnTo` (`/services` par défaut) avec `connected=<service>` ; mobile : `area://services/callback?connected=<service>` |
| Refus de l'utilisateur (`error=access_denied`)                       | même destination avec `error=ACCESS_DENIED&service=<service>`                                                                                 |
| Ticket expiré ou d'un autre service, autre erreur, échange refusé    | même destination avec `error=CONNECTION_FAILED&service=<service>`                                                                             |
| Ticket absent, inconnu ou déjà utilisé                               | `WEB_ORIGIN/services?error=CONNECTION_FAILED&service=<service>` : le client n'est pas connu                                                   |

La migration [0006](db/migrations/0006_service_authorization_requests.sql)
crée `service_authorization_requests`. Une ligne vit dix minutes (horloge
PostgreSQL) et ne garde que l'empreinte SHA-256 du `state`
(`ck_service_authorization_requests_state_hash`). Elle garde aussi le client
(`web` ou `mobile`), le chemin de retour web et le vérificateur PKCE chiffré
comme un credential (champ `codeVerifier`). Chaque démarrage purge les demandes
expirées et la suppression du compte supprime ses demandes.

| Variable                                                     | Rôle                                                                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `SERVER_PUBLIC_URL`                                          | Origine publique du serveur, sans chemin ; `redirect_uri` vaut `<SERVER_PUBLIC_URL>/api/services/<service>/callback` |
| `<SERVICE>_OAUTH_CLIENT_ID`, `<SERVICE>_OAUTH_CLIENT_SECRET` | Identifiants du client OAuth2, par exemple `GITHUB_OAUTH_CLIENT_ID`                                                  |
| `WEB_ORIGIN`                                                 | Destination du retour web ; requise pour démarrer une connexion web                                                  |

Les portées demandées sont celles de C2 pour les composants que le registre
CX-1 déclare pour ce service. Chaque connecteur décrit son autorisation par
une déclaration `OAuthProvider`
([oauthProvider.ts](src/serviceOAuth/oauthProvider.ts) : adresses, PKCE,
paramètres propres, séparateur des portées). Sa fonction `toConnection` lit
la réponse et fait les appels qui suivent l'échange, avec le `fetchJson` que le
flux lui remet. Sans elle, la lecture standard s'applique. La conformité aux
standards est détaillée dans
[C8.md, preuve 3](../../doc/RNCP/C8.md#preuve-3--connexion-dun-service-par-oauth-20).

| Service     | Autorisation                                                                | Après l'échange                                                                |
| ----------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `github`    | GitHub App, PKCE ; permissions de l'application, sans `scope`               | Login lu par `GET /user`                                                       |
| `google`    | PKCE, `access_type=offline` et `prompt=consent` (jeton de rafraîchissement) | Adresse lue par Gmail `users/me/profile`, si la lecture des mails est accordée |
| `instagram` | Instagram Login, sans PKCE ; portées séparées par des virgules              | Jeton d'une heure échangé contre un jeton de 60 jours ; nom lu par `GET /me`   |
| `discord`   | Attend C9 (webhook du salon) : la connexion répond `503`                    | —                                                                              |

#### Applications chez les fournisseurs (C3)

Chaque fournisseur doit renvoyer l'utilisateur sur
`<SERVER_PUBLIC_URL>/api/services/<service>/callback`. Les identifiants vont
dans `.env` (`<SERVICE>_OAUTH_CLIENT_ID`, `<SERVICE>_OAUTH_CLIENT_SECRET`),
jamais dans le dépôt (SEC-1).

- **GitHub** : créer une GitHub App (Settings, Developer settings).
  - URL de retour : celle du service `github`.
  - Permissions de dépôt : `Issues: Read and write` et `Pull requests: Read`, comme dans C2.
  - Installer l'application sur les dépôts à surveiller.
  - Le Client ID et un client secret généré vont dans `.env`.
- **Google** : dans Google Cloud, activer les API Gmail et Google Calendar.
  - Configurer l'écran de consentement en mode test, avec les comptes testeurs.
  - Ajouter les quatre portées de C2.
  - Créer un client OAuth « Application Web » avec l'URL de retour du service `google`.
- **Instagram** : créer une application Meta avec le produit Instagram (API avec connexion Instagram).
  - Déclarer l'URL de retour du service `instagram` dans la connexion d'entreprise.
  - Ajouter les comptes professionnels de test comme testeurs.
  - L'ID et la clé secrète de l'application Instagram vont dans `.env`.

Les tests unitaires sont dans [test/serviceOAuth](test/serviceOAuth).
`serviceOAuth.integration.ts`, lancé par `sh test/db/testPostgres.sh`, joue le
flux sur PostgreSQL 16 avec un fournisseur simulé en HTTP local. Ce fournisseur
n'accepte le code qu'avec le bon secret et le bon vérificateur. Le test couvre
le succès, la réutilisation, l'expiration, le refus de l'utilisateur, le code
refusé, la purge et la cascade.

### Enregistrement, validation et relecture des workflows (#119, #120)

Trois routes privées, protégées par le garde U8, enregistrent, valident et
relisent les workflows du compte de la session :

| Route                          | Corps                  | Réponse                                                     |
| ------------------------------ | ---------------------- | ----------------------------------------------------------- |
| `POST /api/workflows`          | `{ name, definition }` | `201 { id, name, enabled, state, definition, updatedAt }`   |
| `POST /api/workflows/validate` | `{ definition }`       | `200 { valid: true }`, sans rien enregistrer                |
| `GET /api/workflows/{id}`      | —                      | `200`, même forme ; `404 WORKFLOW_NOT_FOUND` si introuvable |

- `name` : espaces de début et de fin retirés, puis 1 à 100 caractères.
- `definition` : forme imbriquée du [modèle](src/workflows/workflowDefinition.ts),
  contrôlée par les DTO. Une forme incorrecte, un champ inconnu ou un
  identifiant `{id}` qui n'est pas un UUID donnent `400 VALIDATION_ERROR`,
  sans rien enregistrer.
- Un workflow est créé désactivé : `enabled: false`, `state: "inactive"`.
  `state` vaut `"active"` quand le workflow est activé.
- Le workflow d'un autre compte répond `404`, comme un identifiant inconnu.
- Les deux réponses portent `Cache-Control: no-store`.

La table `workflows` (migration `0005_workflows.sql`) stocke la définition
dans une seule colonne JSONB, à côté du compte propriétaire (`user_id`,
supprimé en cascade avec le compte), du nom, de l'activation et des dates.
La réponse de `POST` est la ligne écrite : elle montre ce qui a été stocké.
Le choix de cette structure et les mesures sont dans
[C12.md, preuve 2](../../doc/RNCP/C12.md#preuve-2--persistance-dun-workflow).

Une définition de forme correcte passe ensuite les règles de contenu de
[workflowValidation.ts](src/workflows/workflowValidation.ts) (ME3), à la
création comme à la validation à blanc. Une règle enfreinte donne
`422 WORKFLOW_INVALID` avant toute écriture, avec tous les problèmes dans
`details` :

| `rule`                 | Cas                                                       |
| ---------------------- | --------------------------------------------------------- |
| `NO_REACTION`          | Aucune réaction dans tout le workflow (sans `nodeId`)     |
| `DUPLICATE_NODE_ID`    | Identifiant porté par deux nœuds, signalé une seule fois  |
| `UNKNOWN_COMPONENT`    | `component` absent du registre des connecteurs            |
| `WRONG_COMPONENT_KIND` | REAction utilisée comme trigger, ou Action comme réaction |

Une branche vide reste valide. Les formes que le modèle ne permet pas
d'écrire (second trigger, seconde condition, condition imbriquée, branches
qui fusionnent) sont refusées avant, en `400`. Ce module ne dépend pas de
NestJS : il lit les composants par l'interface `ComponentCatalog`, que le
registre des connecteurs satisfait, et une nouvelle règle (références avec
ME4) s'ajoute à `WORKFLOW_CHECKS`. Le choix est justifié dans
[C8.md, preuve 2](../../doc/RNCP/C8.md#preuve-2--validation-dun-workflow-à-lenregistrement).

La liste, la modification, l'activation et la suppression restent à livrer.

### Registre des connecteurs (CX-1, #123)

Chaque service déclare ses Actions et ses REActions dans le contrat de
[connectorContract.ts](src/connectors/connectorContract.ts) : identifiant,
libellés `{ fr, en }`, paramètres (type, `required`, `acceptsReferences`,
contraintes) et clés publiées (`string`, `number` ou `boolean`, selon DF1).
Le `ConnectorsModule` construit au démarrage un `ConnectorRegistry` avec les
connecteurs de [declaredConnectors.ts](src/connectors/declaredConnectors.ts).
Il fournit aussi leurs autorisations OAuth2 au flux de connexion
(`OAUTH_PROVIDERS`). Les paramètres et les clés de chaque composant sont dans
la déclaration de son service.

| Service     | Composants                                                                                                           | Paramètres principaux                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `nasa`      | `nasa_apod_published`                                                                                                | —                                                                         |
| `discord`   | `discord_send_message`                                                                                               | `text` (2 000 caractères), `image_url`                                    |
| `github`    | 4 Actions (issue ouverte, issue assignée, review demandée, PR fusionnée) et 2 REActions (créer une issue, commenter) | `repository` (`propriétaire/nom`, un dépôt par Action)                    |
| `google`    | 2 Actions (mail reçu, événement qui approche) et 2 REActions (envoyer un mail, créer un événement)                   | filtres `sender` et `subject`, `calendar_id`, délais et durées en minutes |
| `instagram` | 2 Actions (publication, commentaire) et 2 REActions (publier une photo, répondre)                                    | `image_url`, `caption`, `comment_id`                                      |
| `weather`   | 2 Actions (pluie prévue, température basse)                                                                          | `latitude`, `longitude`, `hours_ahead`, seuil                             |

- Le registre prend `connection` (`oauth2` ou `none`) dans les
  [métadonnées C2](src/serviceAuthorization/serviceAuthorization.ts), sans
  la recopier.
- Il refuse, et le serveur ne démarre pas, un service ou un composant
  déclaré deux fois, ainsi qu'un composant OAuth2 sans portées dans C2.
  L'identifiant d'un service absent de C2 ne compile pas.
- `findComponent(id)` sert la validation (`UNKNOWN_COMPONENT`,
  `WRONG_COMPONENT_KIND`) ; `services()` servira `/about.json` (CX-2).
- Les interfaces `ActionDetector` (`detect`, polling avec curseur) et
  `ReactionExecutor` (`execute`) sont à implémenter avec la détection NASA
  ([#124](https://github.com/eric-faure-dunand/AREA/issues/124)) et l'envoi
  Discord ([#125](https://github.com/eric-faure-dunand/AREA/issues/125)).
  `message_url` pour Discord attend la confirmation de DF2.

Ajouter un service ne modifie ni la validation, ni le moteur, ni le flux
OAuth2 (ARCH-6) :

1. Ajouter ses portées par composant dans les
   [métadonnées C2](src/serviceAuthorization/serviceAuthorization.ts).
2. Créer `src/connectors/<service>/` avec sa déclaration, son
   `OAuthProvider` s'il demande une connexion, et le `Connector` qui les
   réunit.
3. Ajouter ce `Connector` à `DECLARED_CONNECTORS`.
4. Ajouter ses deux variables `<SERVICE>_OAUTH_*` à `.env.example` et à
   `docker-compose.yml`.

Les tests de
[declaredConnectors.spec.ts](test/connectors/declaredConnectors.spec.ts)
portent sur toute la liste : le nouveau service est vérifié sans nouveau test.
Le contrat est justifié dans
[C13.md, preuve 6](../../doc/RNCP/C13.md#preuve-6--contrat-des-connecteurs).
L'ajout d'un service est montré dans
[C13.md, preuve 7](../../doc/RNCP/C13.md#preuve-7--connecteurs-modulaires).

## Boîte mail de développement

Mailpit capture les messages de test localement. Depuis la racine du dépôt,
démarrer le service et envoyer un message fictif via SMTP avec `curl` :

```bash
docker compose up -d mailpit
sh project/backend/test/testMailpit.sh
```

Le script envoie un message à `recipient@example.test` sur
`127.0.0.1:1025` et vérifie que son sujet apparaît dans la boîte de réception.
Ouvrir [la boîte Mailpit](http://127.0.0.1:8025) dans le navigateur pour
consulter le message.

Le profil Compose `dev` réserve Mailpit au développement. Cibler le service
explicitement active son profil. Les deux ports sont liés à la boucle locale
IPv4. Laisser ce profil désactivé sur le serveur du MVP.

Pour arrêter la boîte locale, utiliser `docker compose stop mailpit`.

### Transport SMTP du backend

Le service de confirmation utilise `WEB_ORIGIN` pour construire le lien
vers `/confirm`. Renseigner une origine seule, par exemple
`http://127.0.0.1:8081` en développement. En production, utiliser une
origine HTTPS.

`MailModule` exporte `MailService.sendText({ to, subject, text })`.
Le transport est créé au premier envoi et réutilisé. Un envoi qui se
termine avec succès indique que le relais SMTP a accepté le message.

| Variable                     | Configuration                                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `SMTP_HOST`, `SMTP_PORT`     | Hôte et port du relais. Pour Mailpit, utiliser `mailpit:1025` depuis Compose ou `127.0.0.1:1025` depuis l’hôte. |
| `MAIL_FROM`                  | Adresse d’expédition seule, sans nom d’affichage.                                                               |
| `SMTP_SECURE`                | `true` pour TLS direct. La valeur par défaut est `false`.                                                       |
| `SMTP_REQUIRE_TLS`           | `true` pour exiger STARTTLS. La valeur par défaut est `false`.                                                  |
| `SMTP_USER`, `SMTP_PASSWORD` | À renseigner ensemble pour un relais authentifié. Mailpit fonctionne sans ces variables.                        |
| `WEB_ORIGIN`                 | Origine publique du client web, sans chemin, paramètres ni fragment. HTTPS en production.                       |

Le service `server` dans `docker-compose.yml` reçoit ces variables depuis
l’environnement Compose, par exemple via un fichier établi à partir de
`.env.example`. La stack standard conserve `NODE_ENV=production`. Une
configuration SMTP absente ou invalide fait échouer l’envoi sans empêcher
le démarrage du serveur. En production, le service exige des identifiants,
TLS direct ou STARTTLS obligatoire, et un certificat valide. Les délais sont de cinq secondes
pour DNS, la connexion et la salutation SMTP, et de dix secondes pour
l’inactivité du socket.

### Brevo en production

Brevo est le relais cible décrit dans l’[ADR-003](../../doc/architecture/decisions/ADR-003-smtp-transactionnel.md).
Le paramétrage suivant réutilise le transport SMTP générique de Nodemailer.
Le port 465 correspond au TLS direct. Renseigner les valeurs propres au
déploiement hors du dépôt, garder `NODE_ENV=production` et utiliser la stack
Compose standard.

| Variable           | Valeur cible                                                              |
| ------------------ | ------------------------------------------------------------------------- |
| `SMTP_HOST`        | `smtp-relay.brevo.com`                                                    |
| `SMTP_PORT`        | `465`                                                                     |
| `SMTP_SECURE`      | `true`                                                                    |
| `SMTP_REQUIRE_TLS` | `false` en TLS direct, car le chiffrement est établi dès la connexion     |
| `SMTP_USER`        | Identifiant SMTP fourni par Brevo                                         |
| `SMTP_PASSWORD`    | Clé SMTP Brevo                                                            |
| `MAIL_FROM`        | Adresse d’expédition validée sur le domaine authentifié                   |
| `WEB_ORIGIN`       | Origine HTTPS publique du client web, sans chemin, paramètres ni fragment |

Brevo utilise une clé SMTP distincte de la clé API. La sortie TCP vers le
relais, l’authentification, le certificat SMTP et la réception doivent être
vérifiés depuis le serveur déployé. L’hébergeur, le domaine et les identifiants
restent à définir. Les [contrôles en ligne](../../doc/management/DEPLOY_CHECK.md#validation-en-ligne-de-u5-à-faire)
sont encore à réaliser.
[Configuration SMTP Brevo](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP)
· [Ports et chiffrement](https://help.brevo.com/hc/en-us/articles/10905415650322-Which-SMTP-port-should-I-use-Port-587-465-or-2525)
(consultés le 19/12/2026).

### Mailpit avec le serveur de la stack

Depuis la racine du dépôt, utiliser le fichier `docker-compose.mailpit.yml`
avec le profil `dev` et un plugin Compose prenant en charge `!override`.
La surcharge règle le serveur local en mode développement et fixe les
paramètres SMTP fictifs pour Mailpit. Les ports du serveur, du web et de
Mailpit sont liés à la boucle locale IPv4.

```bash
test_env=$(mktemp)
test_project="area-mailpit-$(basename "$test_env" | tr '[:upper:].' '[:lower:]-')"
printf 'DB_ADMIN_PASSWORD=test-admin\nDB_SERVER_PASSWORD=test-server\n' > "$test_env"

compose_mailpit() {
  docker compose -p "$test_project" --env-file "$test_env" \
    -f docker-compose.yml -f docker-compose.mailpit.yml --profile dev "$@"
}

compose_mailpit up -d --build server
curl -fsS --retry 15 --retry-connrefused --retry-delay 1 http://127.0.0.1:8080/health
curl -fsS --retry 15 --retry-connrefused --retry-delay 1 http://127.0.0.1:8025/api/v1/messages >/dev/null
curl -fsS http://127.0.0.1:8080/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"compose@example.test","username":"ComposeTest","password":"Mot de passe fictif","locale":"fr"}'
```

Le compte fictif doit recevoir un email dans [Mailpit](http://127.0.0.1:8025).
Pour lancer aussi le client web et le build Android, omettre `server` dans
la commande `up`. Pour supprimer ce projet de test et ses volumes uniquement,
exécuter `compose_mailpit down --volumes` puis `rm "$test_env"`.
Utiliser uniquement le fichier Compose standard pour le déploiement.

### Test d’intégration de l’email de confirmation

Depuis la racine du dépôt, avec Docker démarré :

```bash
sh project/backend/test/testConfirmationMailpit.sh
```

Le script construit l’image finale Node.js 22 Alpine et lance les services
NestJS avec `NODE_ENV=test`. Il envoie un email fictif avec Nodemailer à
une instance Mailpit sur un réseau Docker interne. Il vérifie le
destinataire, le sujet, l’encodage du lien et la mention des 24 heures
via l’API de Mailpit. Il applique aussi les migrations sur un PostgreSQL 16
temporaire, inscrit un compte via HTTP et utilise le jeton reçu par email
pour le confirmer. Il vérifie aussi le renvoi par SMTP, le délai de
renouvellement et l’invalidation de l’ancien lien. Aucun port n’est publié.
Les conteneurs, les données
PostgreSQL de test, le réseau et les tags de test sont retirés à la fin.

## Hachage des mots de passe

`PasswordModule` exporte `PasswordService` pour l'inscription locale (U4)
et la future connexion locale (U6). Le service utilise Argon2id avec
19 456 KiB de mémoire, deux itérations, un degré de parallélisme et un
sel aléatoire généré par `argon2`. Le mot de passe est transmis sans
transformation.

`verify(password, passwordHash)` renvoie `false` quand le mot de passe
ne correspond pas. Un hash invalide ou un échec de la bibliothèque
déclenche une erreur générique sans données sensibles.

## Inscription locale

`POST /api/auth/register` est publique. Démarrer le backend avec
`DATABASE_URL` configurée et les migrations appliquées, puis envoyer une
requête avec des données fictives :

```bash
curl -i http://127.0.0.1:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"Alice@EXAMPLE.TEST","username":"AliceDev","password":"Mot de passe fictif","locale":"fr"}'
```

Exemple de corps de réponse HTTP 201 :

```json
{ "id": "c0a8012e-7f3b-4c1e-9d2a-5b6e7f8a9b0c", "email": "alice@example.test" }
```

Le DTO retire les espaces externes de l'email et du nom d'utilisateur.
L'email est mis en minuscules ; le nom d'utilisateur conserve sa casse.
Le mot de passe est transmis tel quel au hachage. Une fois le compte non
confirmé enregistré, le serveur émet un jeton et conserve uniquement son
empreinte. Il attend ensuite la réponse du relais SMTP, hors transaction
PostgreSQL, selon les délais du transport existant. L’envoi utilise
l’adresse normalisée, sans file d’attente ni nouvelle tentative automatique.

Si l’émission du jeton ou l’envoi échoue, le serveur émet un avertissement
générique et répond toujours `201` avec `{ id, email }`. Le compte reste
non confirmé. `POST /api/auth/confirm/resend` permet de reprendre la
confirmation.

| HTTP | Code               | Cas                                             |
| ---- | ------------------ | ----------------------------------------------- |
| 400  | `VALIDATION_ERROR` | Le corps reçu ne respecte pas le DTO            |
| 409  | `EMAIL_TAKEN`      | L'email normalisé est déjà utilisé              |
| 409  | `USERNAME_TAKEN`   | Le nom d'utilisateur est déjà utilisé           |
| 500  | `INTERNAL_ERROR`   | Échec technique du hachage ou de la persistance |

PostgreSQL tranche les inscriptions concurrentes via ses contraintes
d'unicité. Sur cette route, les erreurs de syntaxe JSON reçoivent aussi
`400 VALIDATION_ERROR` avant la validation du DTO. Un corps trop
volumineux reçoit `413`.

Depuis `project/backend`, lancer `npm test` pour les tests backend et
`sh test/db/testPostgres.sh` pour les tests sur PostgreSQL 16 isolé,
dont le parcours HTTP complet et les inscriptions concurrentes.

## Confirmation du compte

`POST /api/auth/confirm` est une route publique. Le corps JSON doit contenir
uniquement `token`, une chaîne non vide transmise telle quelle au service.
Un jeton valide confirme le compte et est consommé dans la même transaction.
La réponse est alors `204` sans corps.

Un corps invalide ou un JSON mal formé renvoie `400 VALIDATION_ERROR`.
Un jeton inconnu ou déjà utilisé renvoie `400 TOKEN_INVALID`, et un jeton
expiré renvoie `400 TOKEN_EXPIRED`. Un échec technique renvoie
`500 INTERNAL_ERROR` sans détail interne.

Le service de renvoi s’applique aux comptes locaux non confirmés disposant
d’un hash de mot de passe. Sous le verrou du compte, il utilise l’heure
PostgreSQL et la date de création du jeton pour attendre au moins
60 secondes entre deux émissions. En l’absence de jeton, il peut émettre
immédiatement. Une demande prématurée conserve le jeton actif. Un
renouvellement invalide l’ancien lien et conserve uniquement l’empreinte
du nouveau jeton, valable 24 heures.

L’émission initiale conserve un jeton déjà créé par un renvoi concurrent.
Si la confirmation obtient le verrou en premier, un renvoi ultérieur ne
peut plus émettre de jeton.

`POST /api/auth/confirm/resend` accepte un corps JSON contenant seulement
`email`, normalisé comme lors de l’inscription. La route répond `202`
sans corps dès que la demande entre dans la file, avant toute recherche
du compte. Le même statut vaut pour une adresse inconnue, un compte
inéligible ou une demande prématurée. Un corps invalide ou un JSON mal
formé renvoie `400 VALIDATION_ERROR`. Une file saturée renvoie
`500 INTERNAL_ERROR` indépendamment de l’adresse.

La file en mémoire traite les demandes dans l’ordre et contient au plus
32 demandes, traitement en cours inclus. Les demandes en attente peuvent
être perdues au redémarrage du processus. Les échecs après acceptation sont
journalisés sans données sensibles. Si SMTP échoue après renouvellement,
l’ancien lien reste invalide et une nouvelle demande est possible après
le délai de 60 secondes.

`npm test` vérifie le DTO et la route HTTP. `sh test/db/testPostgres.sh`
vérifie la confirmation et la consommation du jeton sur PostgreSQL 16 isolé,
y compris lorsque deux requêtes arrivent en parallèle.

## Organisation

```text
src/
├── main.ts              Démarrage du serveur (port, arrêt propre)
├── listenPort.ts        Calcul du port d'écoute à partir de PORT
├── app.module.ts        Module racine
├── database/            Fournisseur Drizzle et cycle de vie du pool PostgreSQL
├── health/              Module « santé » : GET /health
├── common/config/       Lecture des origines publiques (WEB_ORIGIN, SERVER_PUBLIC_URL)
├── serviceConnections/ Écriture atomique des connexions déléguées
├── serviceOAuth/        Flux OAuth2 de connexion d'un service et ticket à usage unique (C5, C6)
├── connectors/
│   ├── connectorContract.ts  Contrat commun : déclarations, détection, exécution
│   ├── connectorRegistry.ts  Registre construit au démarrage, contrôlé avec C2
│   ├── connector.ts          Un service et son autorisation OAuth2
│   ├── declaredConnectors.ts Connecteurs enregistrés, dans l'ordre du catalogue
│   └── <service>/            Déclaration, autorisation OAuth2 et connecteur de chaque service
└── workflows/
    ├── workflowDefinition.ts   Modèle d'une définition de workflow
    ├── workflowValidation.ts   Règles de contenu, sans framework (422 WORKFLOW_INVALID)
    ├── workflows.service.ts    Validation, enregistrement et relecture en base
    ├── workflows.controller.ts Routes POST /api/workflows, POST /api/workflows/validate, GET /api/workflows/{id}
    └── dto/                    DTO de frontière (forme du JSON reçu) et de réponse
test/
├── listenPort.spec.ts   Tests unitaires du calcul du port
├── health/              Tests unitaires du service, tests fonctionnels de GET /health
├── database/            Tests du fournisseur PostgreSQL
├── serviceConnections/ Tests du remplacement des connexions
├── serviceOAuth/        Tests du flux OAuth2, fournisseur simulé sur PostgreSQL
├── connectors/          Tests du registre, des connecteurs déclarés et de chaque autorisation OAuth2
├── workflows/           Tests du modèle, des DTO, de la validation, des routes et de la persistance, formes interdites à la compilation, mesures
└── testContainer.sh     Test fonctionnel du conteneur
```

`test/workflows/forbiddenShapes.typecheck.ts` n'est jamais exécuté : il fait échouer la compilation de `npm test` si le modèle accepte une forme interdite par le sujet. `test/workflows/measureValidation.ts` et `test/workflows/measurePersistence.ts` ne sont pas des tests : ils produisent les mesures citées dans C12.md (`npx tsc -p tsconfig.json && node dist/test/workflows/measureValidation.js` ; le second demande un PostgreSQL 16 joignable par socket, voir son en-tête).

Les tests sont dans `test/`, avec la même arborescence que `src/` : le test de `src/health/health.service.ts` est `test/health/health.service.spec.ts`. Le code compilé se trouve dans `dist/src/` (serveur), `dist/db/` (schéma) et `dist/test/` (tests). L'image contient le serveur et le schéma compilés.

Les autres conventions de code sont celles de CODING_STANDARDS.md : fichiers en camelCase, commentaires en français.

### Émission interne des sessions AREA (U6)

Le service NestJS `SessionService.issue(userId)` ouvre une session pour un
compte déjà authentifié, local ou OIDC. Il renvoie `accessToken`,
`refreshToken` et `expiresIn` en secondes après validation de la transaction.
L'émetteur crée une session valable au plus 30 jours et conserve uniquement
l'empreinte SHA-256 du jeton de rafraîchissement aléatoire de 32 octets.
Un échec de signature ou d'écriture annule la transaction.

| Variable              | Valeur attendue                                                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SESSION_SIGNING_KEY` | 32 octets aléatoires encodés en base64url canonique sans padding (43 caractères). Clé dédiée à AREA, fournie à l'environnement du processus via la gestion des secrets. Aucune valeur par défaut. |

Une clé absente ou invalide bloque l'émission avec `INTERNAL_ERROR`.
Le démarrage du serveur et les routes existantes restent disponibles.
Compose transmet cette variable au conteneur serveur.
Changer la clé invalide les JWT d'accès signés avec la clé précédente.
Pour générer une clé dans un environnement de confiance et l'enregistrer
dans le gestionnaire de secrets, utiliser le générateur de Node.js :

```sh
node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))'
```

`jose` fournit la signature et la validation JWT, avec types TypeScript
inclus et sans dépendance transitive. Le build CommonJS est pris en charge
à partir de Node 22.12 via `require(esm)`. `jsonwebtoken` est une alternative
CommonJS qui requiert des types séparés. `@nestjs/jwt` fournit une intégration
NestJS autour de `jsonwebtoken`. L'injection de configuration est déjà
assurée par le module Auth. [jose](https://github.com/panva/jose)
· [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken)
· [NestJS JWT](https://github.com/nestjs/jwt)

La politique fixe HS256, le type `area-access+jwt`, l'émetteur `area` et
l'audience `area-api`. Les seuls autres claims sont l'identifiant du compte
(`sub`), celui de la session (`sid`), l'émission (`iat`) et l'expiration
(`exp`). La durée est bornée à 15 minutes et à l'échéance absolue de la
session. `SessionAccessTokenService` fournit à U7 la signature et à U8 la
validation du JWT. U8 vérifie aussi le statut en base avant d'autoriser
un accès. [ADR-007](../../doc/architecture/decisions/ADR-007-local-login-sessions.md)

### Connexion locale HTTP

`POST /api/auth/login` reçoit `{ identifier, password }`. Depuis le
web, envoyer la requête depuis l'origine exacte définie dans
`WEB_ORIGIN`. Le serveur répond `{ user }` et pose les cookies
`area_session` et `area_refresh`. En production, utiliser une origine
HTTPS. Depuis le client mobile natif, envoyer `X-Area-Client: mobile`
sans cookie de session ni Bearer préexistant. La réponse contient
`{ user, tokens }` et aucun cookie.

Un en-tête d'origine manquant ou différent sur une requête navigateur
produit `403 CSRF_ORIGIN_DENIED`, y compris si le mode mobile est demandé.
Les transports mixtes sont refusés avec `400 VALIDATION_ERROR`. Les
succès portent `Cache-Control: no-store`. Les détails HTTP, l'écart de
contrat et la proposition de limitation des tentatives sont décrits
dans [ADR-007](../../doc/architecture/decisions/ADR-007-local-login-sessions.md#politique-http-du-login).

#### Vérification Docker des sessions (U6 à U8)

Depuis la racine du dépôt, avec Node.js, les dépendances web et Chromium
installés, Docker Compose v2, OpenSSL et curl :

```sh
cd project/web
npm ci
npx playwright install chromium
cd ../..
sh test/testLoginStack.sh
```

Le script démarre un projet Compose temporaire avec PostgreSQL 16, les
migrations et les images finales du serveur et du web. Le serveur
utilise le rôle `area_server`. Le proxy HTTPS de test écoute sur
`127.0.0.1:18443` par défaut (modifiable via `LOGIN_STACK_TLS_PORT`).
Le certificat autosigné est réservé au navigateur de test et les
ports des conteneurs sont attribués sur la boucle locale. Le script
utilise des données fictives et supprime ses ressources à la fin.

Résultats du login observés le 23/12/2026 sur la branche U6 :

- Chromium a soumis le formulaire du client web via nginx au backend
  réel. En HTTPS, l'origine correspondait à `WEB_ORIGIN`, la réponse
  était `{ user }` avec `Cache-Control: no-store`, et les deux cookies
  étaient `HttpOnly`, `Secure`, `SameSite=Lax`, sans `Domain`, avec
  leurs chemins respectifs. Le client affichait le compte connecté.
- Une requête HTTP native simulée avec `X-Area-Client: mobile` a reçu
  `{ user, tokens }` sans cookie. Le script ne construit pas l'APK et
  ne vérifie pas le stockage sécurisé sur Android.
- Les refus d'identifiants, de compte non confirmé, d'origine et de
  transport mixte, ainsi que le JSON malformé, ont renvoyé les erreurs
  attendues. PostgreSQL comptait zéro session et zéro empreinte après
  ces refus. Les deux connexions réussies ont créé deux sessions et
  deux empreintes correspondantes. Les marqueurs de mot de passe,
  d'identité externe et de jetons étaient absents des journaux des
  conteneurs contrôlés.
- Après connexion, `GET /api/me` répondait encore `404`. Le client web
  utilise cette route au chargement pour restaurer son état de session.
  Le test valide le login et l'émission des cookies. La restauration
  après rechargement et la déconnexion restaient à intégrer à cette date.

Le refus d'origine `403 CSRF_ORIGIN_DENIED` est observable sur la stack
mais manque dans l'énumération du `403` de `POST /api/auth/login`.
Le commentaire d'en-tête d'`openapi.yaml` désigne `npm run openapi`, absent
du backend. La branche distante `openapi` a été supprimée. Avec l'équipe,
retrouver ou rétablir d'abord le générateur et sa source serveur, puis
déclarer les deux codes `403` et les réponses web et mobile avant de
régénérer le YAML. Le mobile pourra ensuite exécuter `npm run api:generate`
puis `npm run api:check` depuis `project/mobile`. Le web génère aussi
ses types depuis ce contrat et le vérifie en CI (`npm run api:check`
depuis `project/web`). Ce lot ne modifie aucun de ces fichiers générés.

### Rafraîchissement de session (U7)

`POST /api/auth/token` applique le contrôle d'origine du login et renvoie
`Cache-Control: no-store`. Les deux transports utilisent la même rotation
atomique et conservent l'échéance absolue de la session.

- Web : envoyer un POST sans corps avec `area_refresh`. Le serveur répond
  `200 { user }` et renouvelle les cookies `area_session` et `area_refresh`
  avec les attributs du login. Leur durée est limitée au temps restant.
  Un JWT d'accès expiré ne bloque pas la rotation.
- Mobile : envoyer `X-Area-Client: mobile` et le corps JSON
  `{ refreshToken }`, sans cookie ni en-tête `Authorization`. Le serveur
  répond `200 { user, tokens }` sans poser de cookie.

Un corps invalide ou un mélange de transports donne `400 VALIDATION_ERROR`.
Une origine refusée donne `403 CSRF_ORIGIN_DENIED`. Un cookie de
rafraîchissement absent ou un jeton inconnu, expiré, révoqué ou rejoué donne
`401 SESSION_EXPIRED`. Une erreur technique donne `500 INTERNAL_ERROR`.
Si l'émission et l'échéance tombent dans la même seconde, aucun JWT
valide ne peut être émis sans dépasser l'échéance. Le serveur renvoie
`401 SESSION_EXPIRED` et annule la rotation sans consommer le refresh
ni conserver de nouvelle empreinte.

Le rejeu révoque la session, y compris le successeur déjà émis. Les clients
doivent donc mutualiser les demandes concurrentes de rafraîchissement.

Le fichier généré `openapi.yaml` impose encore un corps pour les deux
transports, rend `refreshToken` facultatif et omet le refus d'origine.
Lors de la régénération, rendre le corps facultatif pour le web, exiger
`refreshToken` pour le mobile, préciser les deux réponses `200` et les
cookies, puis ajouter le `403`. Le contrat serveur décrit une réponse
`200` et le client web accepte tout succès HTTP.
[ADR-007](../../doc/architecture/decisions/ADR-007-local-login-sessions.md#rafraîchissement-et-déconnexion-u7)

### Déconnexion (U7)

`POST /api/auth/logout` révoque la session ciblée et répond `204` sans
corps, avec `Cache-Control: no-store`. Aucun jeton n'est émis.

- Web : envoyer un POST sans corps ni Bearer avec les cookies disponibles
  et l'origine configurée. Après révocation, le serveur efface `area_session`
  sur `/api` et `area_refresh` sur `/api/auth` avec `Max-Age=0` et les
  attributs du login. En cas de refus, les cookies restent en place.
- Mobile : envoyer `X-Area-Client: mobile` sans cookie. Utiliser
  `Authorization: Bearer <accessToken>` sans corps, le corps JSON
  `{ refreshToken }` seul ou les deux. Après succès, le client efface
  ses jetons locaux.

Un JWT expiré nécessite le refresh courant de la même session. Si les
deux preuves sont fournies, un refresh consommé ou une incohérence donne
`401 UNAUTHENTICATED` sans révocation. Ce statut couvre aussi les preuves
absentes ou invalides. Un transport mixte ou une entrée mal formée donne
`400 VALIDATION_ERROR`, une origine refusée `403 CSRF_ORIGIN_DENIED`
et un échec technique `500 INTERNAL_ERROR`.

Le contrat généré décrit seulement `sessionCookie` ou `bearer`. À la
prochaine génération, préciser `area_refresh`, le mode mobile et son
corps facultatif, la cohérence des preuves, l'effacement des cookies
et le refus `403`. [ADR-007](../../doc/architecture/decisions/ADR-007-local-login-sessions.md#rafraîchissement-et-déconnexion-u7)

### Intégration du cycle des sessions (U7, lot 6)

Relancer `sh test/testLoginStack.sh` depuis la racine avec les mêmes
prérequis que pour U6. Le script réutilise le projet Compose temporaire,
le serveur Node 22 Alpine, PostgreSQL 16 avec le rôle applicatif
`area_server`, nginx et le proxy HTTPS local de test.

Résultats observés le 24/12/2026 et confirmés le 26/12/2026 sur la branche U7 :

- Chromium a utilisé le formulaire de connexion et le bouton de déconnexion
  du client web. Entre les deux, le test a lancé un `fetch` de même origine
  depuis la page, sans corps, vers `/api/auth/token`. Le serveur a répondu
  `200 { user }` et Chromium a enregistré les deux cookies renouvelés.
  Après le `204` de déconnexion, les deux cookies avaient disparu du
  navigateur et le refresh de la session révoquée a reçu `401 SESSION_EXPIRED`.
- En HTTP mobile simulé, le login et la rotation ont renvoyé
  `{ user, tokens }` sans cookie. Le rejeu du refresh initial a produit
  `401 SESSION_EXPIRED` et rendu son successeur inutilisable. Pour une
  autre session, le test a signé un JWT expiré avec la clé éphémère
  de la stack. Le JWT seul a reçu `401 UNAUTHENTICATED`. Avec le refresh
  courant, la déconnexion a renvoyé `204` sans émettre de jeton.
- PostgreSQL a conservé l'identifiant et l'échéance initiale à chaque
  rotation. Le bilan était de trois sessions révoquées, cinq empreintes
  et aucune session active. Les journaux de `db`, `server` et
  `client_web` ne contenaient aucun des marqueurs fictifs recherchés
  pour les identifiants, mots de passe, jetons, empreintes et clé de
  signature. Ce contrôle porte sur les requêtes de cette stack.

### Protection des routes privées et profil (U8)

Le garde global protège les routes par défaut. Les routes publiques
portent `@Public()`. La déconnexion utilise `@SessionRevocation()` pour
accepter les preuves prévues par U7, y compris un refresh courant seul.
Pour les autres accès privés, le serveur vérifie le JWT et relit la
session dans PostgreSQL à chaque requête. Le compte et la session doivent
correspondre à `sub` et `sid`, sans révocation ni expiration.

`GET /api/me` accepte `area_session` ou un Bearer, sans exiger `Origin`
ni `X-Area-Client`. Le profil est directement `{ id, email, username,
identities }` avec `Cache-Control: no-store`. Chaque identité expose
uniquement `provider`. Un refresh seul ne permet pas de lire le profil.
Une preuve absente ou invalide donne `401 UNAUTHENTICATED`, un mélange
de transports `400 VALIDATION_ERROR` et une erreur technique
`500 INTERNAL_ERROR`. Ces réponses figurent dans l'OpenAPI serveur.
Les écarts du login, du refresh et de la déconnexion décrits plus haut
restent à corriger lors de la régénération du contrat.

#### Résultats Docker observés le 26/12/2026

Le script `sh test/testLoginStack.sh` vérifiait alors les deux routes privées
implémentées, `GET /api/me` et `POST /api/auth/logout`. Sans preuve,
les deux renvoient `401 UNAUTHENTICATED`. La requête de déconnexion
web utilise l'origine autorisée pour isoler le contrôle des preuves.

- Chromium recharge la page et retrouve le profil après un seul
  `GET /api/me` à `200`. Le test retire ensuite uniquement
  `area_session` et recharge la page. Le proxy HTTPS observe la
  séquence réelle `GET /api/me` à `401`, `POST /api/auth/token` à
  `200`, puis `GET /api/me` à `200`. Le client web déclenche lui-même
  la rotation et affiche le profil. Chromium conserve les deux cookies
  renouvelés, puis les supprime à la déconnexion.
- Le Bearer mobile donne accès au même profil. Après déconnexion ou
  rejeu du refresh, le JWT de la session révoquée reçoit immédiatement
  `401 UNAUTHENTICATED` avant son expiration. Une autre session du
  même compte reste utilisable dans les deux cas.
- Les journaux de `db`, `server` et `client_web` ne contenaient aucun
  des marqueurs fictifs recherchés, y compris le hash du mot de passe,
  les identifiants de session, les jetons et leurs empreintes.

#### Intégration restante

- **M7** doit connecter les appels mobiles, stocker les deux jetons de
  façon sécurisée, remplacer la paire après rotation et la supprimer à
  la déconnexion. Le client API ajoute actuellement le Bearer si un
  jeton est disponible. Il faut l'omettre pour `/token`. Le test HTTP
  ne valide pas l'APK, le stockage Android ni la reprise après redémarrage.
- **Concurrence** : le client web partage désormais le rafraîchissement
  en cours entre les requêtes d'un même onglet qui reçoivent un `401`
  hors authentification. La coordination entre onglets et la mutualisation
  côté mobile restent à intégrer. Deux demandes avec le même refresh
  peuvent révoquer la session même si la première a réussi. Après
  `401 SESSION_EXPIRED`, revenir à la connexion sans rejouer l'ancien jeton.
