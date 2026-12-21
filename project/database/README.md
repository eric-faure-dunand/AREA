# Persistance AREA

Base de données d'AREA : PostgreSQL 16 (choix justifié dans [PERSISTANCE_SELECTION.md](../../doc/Backend/selection/PERSISTANCE_SELECTION.md)).

Ce dossier contient le conteneur de la base. Le schéma et les migrations appartiennent au serveur : Drizzle, dans [project/backend/db/](../backend/db/) ([ADR-001](../../doc/architecture/decisions/ADR-001-drizzle-persistence.md)).

## Dans la stack

La base est un service à part, `db`, comme prévu par [ADR-002](../../doc/architecture/decisions/ADR-002-decomposition-en-conteneurs.md) et [ARCHITECTURE.md](../../doc/architecture/ARCHITECTURE.md) : sans port publié, joignable seulement par le réseau interne de Compose.

| Service | Rôle | Réseaux |
|---|---|---|
| `db` | PostgreSQL, données sur le volume `db_data` | `database` (interne) |
| `migrate` | Applique les migrations Drizzle avec le superutilisateur, puis s'arrête. Image : étape `migrate` du [Dockerfile du serveur](../backend/Dockerfile) | `database` |
| `server` | Reçoit `DATABASE_URL`, qui le connecte avec le rôle `area_server` | `default` et `database` |

Le réseau `database` est `internal` : ni l'hôte, ni Internet, ni `client_web` n'y ont accès.

Ordre de démarrage : `db` devient `healthy`, `migrate` applique les migrations, puis `server` démarre. À l'arrêt, Compose suit l'ordre inverse : le serveur s'arrête avant la base. PostgreSQL reçoit SIGINT, son arrêt « fast » : il écrit un point de contrôle et sort avec le code 0, sans récupération au démarrage suivant.

## Lancer

Depuis la racine du dépôt :

```bash
cp .env.example .env    # puis remplacer les mots de passe
docker compose up --build
docker compose exec db psql -U postgres -d area    # inspecter la base
docker compose down                                # arrête tout ; les données restent sur le volume
```

Les mots de passe entrent dans une URL (`DATABASE_URL`) : n'y mettre que des lettres, des chiffres, `-` et `_`.

Pour ne lancer que la base, les migrations et le serveur, sans construire l'APK : `docker compose up --build server`.

## Conteneur

L'image se construit depuis ce dossier, sans étape manuelle ([Dockerfile](Dockerfile)) :

```bash
docker build -t area-database project/database
docker run --rm -e POSTGRES_PASSWORD=… -e DB_SERVER_PASSWORD=… area-database
```

| Élément | Valeur |
|---|---|
| Image de base | `postgres:16-alpine` (image officielle) |
| Base | `area`, en UTF-8, locale `C.UTF-8` |
| Port | `5432`, jamais publié sur l'hôte |
| Données | `/var/lib/postgresql/data` |
| Santé | `healthy` quand PostgreSQL accepte les connexions TCP (`pg_isready`) |
| Utilisateur | `postgres` (non-root) |
| Arrêt | `docker stop` envoie SIGINT : arrêt « fast », code de sortie 0 |

Aucun secret n'est copié dans l'image : les mots de passe passent par les variables d'environnement.

## Journaux PostgreSQL et credentials

L’image donne les réglages suivants à PostgreSQL au démarrage, via
le [Dockerfile](Dockerfile). Ils s’appliquent après reconstruction et
recréation du conteneur `db`, y compris si le volume `db_data` existe déjà.
Les options de la ligne de commande priment sur les réglages du volume.
Les privilèges de `area_server` restent les mêmes.

| Réglage | Effet recherché |
|---|---|
| `log_error_verbosity=terse` | Garde le message d’erreur principal, par exemple le nom d’une contrainte, et retire `DETAIL`, qui peut contenir la ligne rejetée, ainsi que `HINT`, `QUERY` et `CONTEXT`. |
| `log_parameter_max_length=0` | Écarte les valeurs des paramètres dans les traces SQL hors erreurs prises en charge par ce réglage. |
| `log_parameter_max_length_on_error=0` | Écarte les valeurs des paramètres éventuellement attachées aux erreurs. Ce réglage seul ne filtre pas le détail d’une ligne rejetée. |
| `log_statement=none` | Désactive la journalisation systématique des instructions SQL. |
| `log_min_error_statement=panic` | Retire le texte SQL des erreurs ordinaires tout en laissant leurs messages enregistrés. |

[Réglages de journalisation](https://www.postgresql.org/docs/16/runtime-config-logging.html)
· [Priorité des réglages](https://www.postgresql.org/docs/16/config-setting.html)
(documentation PostgreSQL 16, consultée le 21/12/2026).

Le niveau des messages d’erreur reste inchangé. Le diagnostic perd le
détail de la ligne et du SQL fautif. Ces réglages ne filtrent pas le texte
du message principal, les traces applicatives ou celles d’extensions et
d’outils externes. Le code doit continuer à paramétrer les requêtes et à
expurger les exceptions. Toute surcharge de la commande de démarrage,
du niveau de journalisation ou des réglages d’une session
d’administration doit être revue avant usage avec des données réelles.

Le [test de stack](../../test/testStack.sh) utilise `area_server` depuis le
conteneur du backend. Il vérifie qu’une écriture paramétrée réussit, qu’une
ligne invalide déclenche une erreur de contrainte au diagnostic visible,
et que les marqueurs fictifs sont absents des journaux PostgreSQL et
applicatifs. Il répète le contrôle après recréation de la base sur le même
volume, avec un ancien réglage de verbosité encore présent dans ce volume.

## Rôles

| Rôle | Utilisé par | Droits |
|---|---|---|
| `postgres` | Service `migrate`, administration | Superutilisateur |
| `area_server` | Serveur (hooks compris, dans le même processus) | Se connecte à `area`, lit et écrit les lignes des tables. Ne crée, ne modifie ni ne supprime aucune table |

Les tables créées par les migrations (donc par `postgres`) sont accessibles à `area_server` grâce aux droits par défaut posés au premier lancement par [initdb/createServerRole.sh](initdb/createServerRole.sh). Un seul rôle applicatif suffit au MVP ([ARCHITECTURE.md](../../doc/architecture/ARCHITECTURE.md)).

## Mots de passe et premier lancement

| Variable du conteneur | Rôle | Dans `.env` |
|---|---|---|
| `POSTGRES_PASSWORD` | `postgres` | `DB_ADMIN_PASSWORD` |
| `DB_SERVER_PASSWORD` | `area_server` | `DB_SERVER_PASSWORD` |

Les deux mots de passe ne servent à créer les rôles qu'au **premier lancement**, quand le volume est vide. Ensuite :

- changer `.env` ne change pas les mots de passe des rôles. Il faut les changer dans la base (`ALTER ROLE`), ou repartir d'un volume vide avec `docker compose down -v`, **ce qui efface les données** ;
- si le premier lancement échoue, le volume contient une base à moitié initialisée, sans `area_server`, et l'image ne relance plus l'initialisation. Supprimer le volume (`docker compose down -v`) avant de relancer. Compose empêche le cas le plus courant : il refuse de démarrer sans les deux mots de passe.

## Tests

| Commande (depuis la racine) | Ce qui est vérifié |
|---|---|
| `./project/database/test/testContainer.sh` | Le conteneur seul : refus de démarrer sans `DB_SERVER_PASSWORD`, UTF-8, non-root, mot de passe de `area_server` vérifié depuis un autre conteneur, moindre privilège, arrêt propre, données relues par un nouveau conteneur sur le même volume |
| `./test/testStack.sh` | `db`, `migrate` et `server` ensemble : base privée, migrations, connexion en `area_server`, journaux SQL et applicatifs sans credentials, arrêt propre et données conservées après recréation du conteneur |

Les deux scripts utilisent leurs propres conteneurs, volumes et mots de passe de test : ils ne touchent pas à la stack de développement. Prérequis : Docker ; pour `testStack.sh`, curl et le port 8080 libre.

## Organisation

```text
Dockerfile                    Image : PostgreSQL officiel, base area, healthcheck
initdb/createServerRole.sh    Premier lancement : rôle area_server et ses droits
test/testContainer.sh         Test fonctionnel du conteneur
```

## Pas encore traité

| Sujet | Où |
|---|---|
| Sauvegarde et restauration | Feature SYS-BACKUP |
| Mots de passe en fichiers (`POSTGRES_PASSWORD_FILE`) plutôt qu'en variables, visibles par `docker inspect` | À décider avant une mise en production |
| TLS entre le serveur et la base | Non nécessaire sur le réseau interne en local |
