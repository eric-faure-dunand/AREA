# PoC de persistance : code exploratoire

Preuve pratique pour le choix de persistance (issue #18 : candidats et grille ; résultats à reporter dans l'issue #20). Les scénarios correspondent aux PoC de `PERSISTENCE_CANDIDATES.md`.

## Données stockées et relues

Comptes (auth locale), identités OIDC liées à un compte local, connexions aux services avec **jeton chiffré**, workflows à nombre variable de nœuds, événements déjà vus (déduplication), enregistrements d'exécution.

## Lancer

```bash
pip install psycopg[binary] pymongo cryptography
python3 run_poc.py sqlite     # aucun serveur requis
python3 run_poc.py postgres   # PG_HOST, PG_PORT (défaut 127.0.0.1:54329) ; utilisateur poc_admin / adminpw
python3 run_poc.py mongo      # MONGO_URI (défaut mongodb://127.0.0.1:27017)
python3 report.py             # produit results/RESULTS.md
docker compose up -d          # lance PostgreSQL et MongoDB (non testé ici, voir plus bas)
```

Avec le `docker-compose.yml` fourni, utiliser `PG_PORT=54329`. Chaque scénario part d'une base neuve.

## Ce qui a réellement été exécuté

| Candidat | Statut |
|---|---|
| PostgreSQL 16.15 | **Exécuté**, serveur local réel (hors Docker) : 10 scénarios sur 10 réussis |
| SQLite 3.53.1 | **Exécuté** : 10 scénarios sur 10 réussis |
| MongoDB | **NON exécuté** : le binaire serveur n'a pas pu être téléchargé (accès bloqué) et il n'y avait pas de démon Docker. Le code (`backends/mongo.py`) a seulement passé un test de fumée contre un simulateur en mémoire (S1, S2, S6, S7, S9) qui vérifie l'absence d'erreur de programmation, **pas** le comportement de MongoDB (concurrence, transactions, index uniques réels). **À lancer par un membre avec Docker avant de noter MongoDB.** |

## Observations (à reporter dans le document de sélection)

- **Unicité et déduplication** : PostgreSQL et SQLite refusent les doublons (email, `(provider, sub)`, connexion par `(user, service)`, événement). Avec 2 processus sur les mêmes 1000 événements : PostgreSQL 500 / 500 nouveaux (vraie contention), SQLite 1000 / 0 (un processus a tout traité : unicité prouvée, peu d'entrelacement observé).
- **Workflows** : 6, 50 et 500 réactions stockés et relus à l'identique dans les deux bases ; aucune limite structurelle de 4. Les règles de validation (clé non déclarée, référence vers un nœud postérieur, deux conditions, fusion de branches) sont appliquées **par l'application**, identiques pour tous les candidats : la base ne les impose pas.
- **Concurrence API + worker** : 0 erreur sur PostgreSQL et sur SQLite avec attente de verrou de 5 s. SQLite **sans** attente de verrou : erreurs « database is locked » (3 côté API, 1975 côté worker sur 2000 écritures). Un seul écrivain à la fois : à régler par configuration, et non testé avec deux conteneurs sur un volume partagé.
- **Jetons** : chiffrement authentifié (AES-GCM) côté application. Dans un dump, le témoin en clair est visible une fois, le jeton chiffré jamais. Altérer un octet (version, nonce, contenu, tag) est détecté dans 100 % des cas essayés. Ce résultat vient du chiffrement applicatif et ne distingue pas les candidats.
- **Moindre privilège** : sous PostgreSQL, un rôle « worker » ne peut pas lire les utilisateurs ni supprimer des workflows, et le rôle « API » ne peut ni supprimer ni créer de table. Sous SQLite, pas de rôles : seuls les droits du fichier protègent la base.
- **Injection** : valeur `x'); DROP TABLE users;--` stockée et relue telle quelle, table intacte, avec des requêtes paramétrées (PostgreSQL, SQLite).
- **Agrégation** (10 000 runs, résultats exacts) : 1,13 ms sur PostgreSQL, 0,88 ms sur SQLite ; insertion de 10 000 lignes : 152 ms et 17 ms. Ces chiffres comparent un serveur sur le réseau local et un fichier local, ils ne sont pas à généraliser.
- **Sauvegarde / restauration** après destruction des données : PostgreSQL (`pg_dump` puis `pg_restore`) 88 ms et 128 ms, jeton et workflow relus, droits des rôles conservés. SQLite (API de sauvegarde puis copie) 4 ms et 2 ms.
- **Suppression d'un compte** : avec les clés étrangères en cascade, identités, jetons, workflows et runs disparaissent. MongoDB n'a pas de cascade : il faudrait le faire à la main (écrit dans le backend, non vérifié).
- **Redémarrage** : données relues après redémarrage de PostgreSQL (0,2 s) et réouverture du fichier SQLite.
- **Piège rencontré** : une base PostgreSQL créée sans encodage UTF-8 (cas d'une locale « C ») renvoie les textes en octets avec le pilote Python. Le script crée la base en UTF-8 ; l'image Docker officielle est en UTF-8 par défaut.

## Ce que ce PoC ne couvre pas

- **E1 (démarrage via Docker Compose)** : non vérifié, pas de démon Docker. Le `docker-compose.yml` est un point de départ non testé.
- **S1** (base non exposée sur le réseau) : seule l'authentification par rôle a été utilisée ; l'exposition réseau n'est pas testée.
- **MongoDB** : tout, voir plus haut.
- Plusieurs conteneurs applicatifs sur SQLite, charge soutenue, volumétrie réaliste, TLS, journalisation d'audit.
- Les critères de maturité, de licence, de courbe d'apprentissage et d'intégration à l'ORM ne se mesurent pas par du code.
