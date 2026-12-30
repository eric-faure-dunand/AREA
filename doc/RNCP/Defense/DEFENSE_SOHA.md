# Défense d'une décision d'architecture : le choix de la persistance (membre 4)

| | |
|---|---|
| Membre | Soha Larbi, GitHub [AyoSoja](https://github.com/AyoSoja), membre 4 |
| Issue | [#309](https://github.com/eric-faure-dunand/AREA/issues/309) |
| Point de départ | Question architecturale du M1 ([#29](https://github.com/eric-faure-dunand/AREA/issues/29)) |
| Décision défendue | **PostgreSQL** comme base du serveur, contre SQLite et MongoDB |
| Mes tâches | [#18](https://github.com/eric-faure-dunand/AREA/issues/18) (candidats et grille), [#19](https://github.com/eric-faure-dunand/AREA/issues/19) (PoC), [#20](https://github.com/eric-faure-dunand/AREA/issues/20) (document) ; PR [#92](https://github.com/eric-faure-dunand/AREA/pull/92) |
| Compétences RNCP | C7, C14, modalité E2 (section 10) |
| État au | 30/12/2026 ; PoC rejoué ce jour (section 4) |

Ce document sert de support à l'explication orale. Il suit l'ordre demandé : besoin, alternatives, preuves, décision, compromis, résultat observé. Chaque affirmation indique où la vérifier.

---

## 1. Point de départ : ma question du M1

Au M1, ma question architecturale était : **« Quelle métrique et quel jeu de données prouvent le comportement du nœud IA ? »** ([OWNERSHIP.md](../features/OWNERSHIP.md#question-architecturale-candidate-par-membre)). [FEATURE_SELECTION.md §5](../features/FEATURE_SELECTION.md#5-répartition-proposée-et-question-architecturale-par-membre) la complète : « …et comment garder une trace des décisions ? ». Elle est liée à mes features AI-EVAL et ENG-ADR.

**Pourquoi je ne défends pas cette question.** AI-EVAL a besoin d'AI-NODE, qui a besoin du moteur d'exécution. Au 30/12/2026, le moteur n'est pas livré ([ARCHITECTURE.md §6](../architecture/ARCHITECTURE.md#6-état-au-regard-du-mvp)), et AI-EVAL n'est engagée au MVP que comme « progrès sans engagement » ([FEATURE_SELECTION.md §6](../features/FEATURE_SELECTION.md#6-objectif-au-mvp-milestone-2)). Il n'existe donc ni jeu de données, ni mesure, ni résultat observé : je ne pourrais pas remplir les six points demandés honnêtement.

**Ce que je défends à la place.** La seconde moitié de ma question, « garder une trace des décisions », s'applique à la persistance. J'ai porté cette décision de bout en bout : la grille, le PoC, le document. Elle est écrite, elle a été révisée une fois, et elle est observable dans le code. Elle répond aussi à une piste du sujet citée dans #29 : comment les événements des hooks sont identifiés et persistés pour ne pas traiter deux fois la même occurrence.

La question AI-EVAL reste ouverte. Elle sera traitée quand AI-NODE existera.

---

## 2. Besoin

Le besoin vient du sujet et de nos décisions d'architecture ([PERSISTANCE_SELECTION.md §2](../Backend/selection/PERSISTANCE_SELECTION.md#2-besoin)) :

| Donnée | Garantie attendue |
|---|---|
| Comptes locaux | E-mail et identifiant uniques |
| Identités externes (OIDC) | Couple `(fournisseur, sub)` unique, lié à un seul compte |
| Accès délégués (OAuth2) | Un enregistrement par `(utilisateur, service)` ; jeton illisible dans un dump ; supprimé avec le compte |
| Workflows | Nombre de réactions non borné, relu à l'identique |
| Occurrences vues par les hooks | Marquage « déjà vu » atomique, même avec des écritures concurrentes |
| Runs | Agrégats exacts et historique |
| Exploitation | Lancement par Docker Compose, données gardées après redémarrage, sauvegarde et restauration |

Deux exigences pèsent le plus : la **déduplication atomique** (sinon un hook redéclenche un workflow) et la **sécurité** (le sujet insiste sur le moindre privilège et sur les jetons délégués).

---

## 3. Alternatives

| Candidat | Pourquoi il est dans la comparaison |
|---|---|
| **PostgreSQL 16** | Relationnel avec JSONB : données relationnelles et workflows semi-structurés dans un même moteur |
| **SQLite** | Borne basse : aucune infrastructure |
| **MongoDB** | Référence « documents » : un workflow est naturellement un document |

La grille ([PERSISTENCE.md](../Backend/selection/PERSISTENCE.md)) a des critères éliminatoires et des critères notés sur 100. La règle que je me suis fixée : **aucune note sans preuve**, c'est-à-dire un scénario du PoC ou une source.

---

## 4. Preuves

Le PoC ([persistence-poc/](../../persistence-poc/README.md)) joue les mêmes 10 scénarios sur chaque base. Chaque scénario part d'une base neuve.

**Pourquoi je l'ai rejoué le 30/12/2026.** Le `RESULTS.md` commité le 30/11 indiquait PostgreSQL « NON EXÉCUTÉ » (connexion échouée lors de la dernière exécution), alors que le document de sélection s'appuie sur une exécution PostgreSQL réussie. J'ai relancé `run_poc.py postgres` et `run_poc.py sqlite` sur PostgreSQL 16.15 et SQLite 3.53.1 : [RESULTS.md](../../persistence-poc/results/RESULTS.md) contient maintenant les deux exécutions du 30/12.

| Scénario | PostgreSQL 16.15 (30/12) | SQLite 3.53.1 (30/12) | MongoDB 7.0.48 (30/11, voir plus bas) |
|---|---|---|---|
| S1 Unicité des comptes, identités et connexions | OK | OK | OK |
| S2 Workflow de 6, 50 et 500 réactions relu à l'identique | OK | OK | OK |
| S3 Déduplication : 2 processus sur 1000 événements | OK, 500 / 500 (vraie concurrence) | OK, 0 / 1000 (peu d'entrelacement) | OK, 502 / 498 |
| S4 Écritures concurrentes, 2 × 2000 | 0 erreur | 0 erreur avec attente de verrou ; **sans attente : 37 et 1870 erreurs « database is locked »** | 0 erreur |
| S5 Jeton chiffré absent du dump, altération détectée | OK | OK | OK |
| S6 Moindre privilège et injection | OK : rôles distincts prouvés | Injection OK ; **aucun rôle** dans le moteur | Injection OK ; rôles **« à tester »** |
| S7 Agrégation de 10 000 runs | 0,89 ms | 0,56 ms | 11,93 ms |
| S8 Sauvegarde puis restauration | OK (92 ms et 88 ms) | OK | **Non testé** |
| S9 Suppression d'un compte et de ses données | OK, cascade en base | OK, cascade (à activer à chaque connexion) | OK, **suppression écrite à la main** collection par collection |
| S10 Données relues après redémarrage | OK (0,2 s) | OK | OK |

Les chiffres varient d'une exécution à l'autre, et ceux de [PERSISTANCE_SELECTION.md §5](../Backend/selection/PERSISTANCE_SELECTION.md#5-preuves-du-poc) viennent de l'exécution du 30/11. Par exemple, sans attente de verrou, SQLite avait donné 3 et 1975 erreurs le 30/11, contre 37 et 1870 le 30/12. La conclusion ne change pas : un seul écrivain à la fois. Les temps d'un serveur et d'un fichier local ne sont pas comparables entre eux.

**L'exécution MongoDB.** Le fichier [mongo.json](../../persistence-poc/results/mongo.json) date du 30/11 à 15:52. La PR [#92](https://github.com/eric-faure-dunand/AREA/pull/92) qui contenait le document de sélection a été mergée à 15:26, donc avant cette exécution, dont le résultat n'a jamais été reporté. Le document, le README du PoC et [BENCHMARK.md](../BENCHMARK.md) disent encore « MongoDB non mesuré ». Je n'ai pas pu rejouer MongoDB ici : pas de serveur MongoDB ni de démon Docker dans cet environnement.

---

## 5. Décision

**PostgreSQL est retenu** ([PERSISTANCE_SELECTION.md §9](../Backend/selection/PERSISTANCE_SELECTION.md#9-choix-final--postgresql)).

| Contre | Pourquoi il n'est pas retenu **pour ce projet** |
|---|---|
| SQLite | Un seul écrivain à la fois (S4) alors que des requêtes et des hooks écrivent en même temps ; aucun rôle pour séparer le serveur des migrations (S6). Note : 68 % contre 91 % pour PostgreSQL sur les critères mesurés, écart stable même avec les critères non notés |
| MongoDB | Il passe les scénarios mesurés, mais les garanties qui comptent le plus pour la sécurité et l'intégrité ne sont pas prouvées (rôles, sauvegarde) ou reposent sur notre code (suppression des données liées). La majorité de nos données est relationnelle : comptes, identités, connexions, runs. PostgreSQL couvre aussi le côté « document » avec JSONB |

**L'exécution MongoDB change-t-elle la décision ?** Non, mais elle change l'argument. Le document disait « MongoDB écarté provisoirement, non prouvé ». Les résultats du 30/11 montrent que MongoDB n'échoue à aucun critère éliminatoire testé. Le rejet tient donc sur ce que PostgreSQL garantit **en base** (rôles, cascade, contraintes) et que MongoDB laisserait à l'application. Il ne tient pas sur un échec de MongoDB.

---

## 6. Compromis

| Ce que l'équipe accepte | Où c'est visible aujourd'hui |
|---|---|
| Un conteneur de plus à lancer et à sauvegarder | Service `db` ([project/database](../../project/database/README.md)) |
| Des migrations à écrire et à appliquer | Service `migrate` et [db/migrations](../../project/backend/db/migrations/) |
| Des identifiants et des rôles à provisionner | Rôle `area_server` créé au premier lancement ([README de la base](../../project/database/README.md#rôles)) |
| Pas de « zéro configuration » comme SQLite | Les tests du serveur démarrent un PostgreSQL 16 temporaire ([testPostgres.sh](../../project/backend/test/db/testPostgres.sh)) |

**Révision de la décision.** Mon document supposait deux processus, l'API et un worker de hooks, chacun avec son rôle. Le passage à un monolithe seul ([ARCHITECTURE.md §5](../architecture/ARCHITECTURE.md#5-décision--pas-de-worker-séparé-au-mvp)) a réduit ce point à **un seul rôle applicatif** et un superutilisateur réservé aux migrations. Le choix de PostgreSQL tient toujours, pour une raison plus étroite ([PERSISTANCE_SELECTION.md §14](../Backend/selection/PERSISTANCE_SELECTION.md#14-révision-du-30122026--un-seul-processus-serveur)).

---

## 7. Résultat observé

| Ce que la décision promettait | Ce qu'on observe dans le produit au 30/12/2026 |
|---|---|
| PostgreSQL lancé par Docker Compose, non exposé | Image `postgres:16-alpine` ([Dockerfile](../../project/database/Dockerfile)), sur le réseau interne `database`, sans port publié ([#111](https://github.com/eric-faure-dunand/AREA/issues/111), Eric) |
| Unicité garantie par la base | 6 contraintes et 1 index d'unicité dans les migrations, nommés selon NOM-13 ; refus des doublons testé ([schema.integration.ts](../../project/backend/test/db/schema.integration.ts)) |
| Écritures atomiques sous concurrence | `ON CONFLICT` utilisé par le serveur pour les jetons de confirmation et les connexions aux services |
| Suppression d'un compte et de ses données | Clés étrangères `ON DELETE CASCADE` ([schema.ts](../../project/backend/db/schema.ts)) ; testé pour les connexions, les workflows et les jetons |
| Workflows stockés tels quels | Colonne `definition` en JSONB (migration 0005, [#119](https://github.com/eric-faure-dunand/AREA/issues/119)) |
| Moindre privilège | `area_server` lit et écrit les lignes, sans droit sur le schéma ; vérifié par le [test de stack](../../test/testStack.sh) |
| Tests sur la vraie base | Job CI « Server tests on PostgreSQL 16 » ([Build.yml](../../.github/workflows/Build.yml)) ; rejoué ici le 30/12 : **116 tests, 116 réussis** |

L'ORM n'est pas ma décision : Ana a choisi Drizzle sur la base de PostgreSQL ([ADR-001](../architecture/decisions/ADR-001-drizzle-persistence.md)).

**Pas encore observé :**

- **Déduplication des hooks (S3).** La table des occurrences vues et le module `hooks` sont à livrer ([#123](https://github.com/eric-faure-dunand/AREA/issues/123)). C'est la garantie la plus importante du choix, et elle n'est prouvée que dans le PoC.
- **Sauvegarde et restauration (S8)** dans la stack : c'est le rôle de SYS-BACKUP, pas encore livrée.

---

## 8. Ce que je referais autrement

- **La double notation n'a jamais été faite.** Les notes du §7 de PERSISTANCE_SELECTION.md sont restées une proposition d'une seule personne.
- **La relecture de la PR #92 n'a laissé aucune trace.** Eric l'a approuvée sans commentaire. Nos standards de relecture, écrits plus tard ([C14.md](C14.md#preuve-1--processus-de-relecture)), rejettent justement l'approbation sans commentaire.
- **Le résultat MongoDB n'a pas été reporté.** J'aurais dû rejouer `report.py` et relire `RESULTS.md` avant le merge, et non après.
- **Des liens du document de sélection sont cassés.** Il renvoie à `PERSISTENCE_CANDIDATES.md` (la grille est dans [PERSISTENCE.md](../Backend/selection/PERSISTENCE.md)) et à `poc/persistence/README.md` (le PoC est dans `persistence-poc/`).

---

## 9. Questions probables et réponses

| Question | Réponse courte | Preuve |
|---|---|---|
| Pourquoi pas SQLite, plus simple ? | Un seul écrivain à la fois, et aucun rôle pour séparer le serveur des migrations | S4, S6 |
| MongoDB passe vos scénarios : pourquoi pas lui ? | Les rôles et la sauvegarde ne sont pas prouvés, et la suppression des données liées serait notre code au lieu d'une cascade en base | `mongo.json` S6, S8, S9 |
| Comment empêchez-vous de traiter deux fois la même occurrence ? | Une contrainte d'unicité sur `(hook, identifiant de l'occurrence)` : l'insertion du doublon échoue, l'occurrence est ignorée | S3 ; à livrer dans le produit (#123) |
| Le passage au monolithe a-t-il invalidé votre choix ? | Non : la concurrence vient aussi des requêtes et des hooks dans le même processus, et le moindre privilège sépare toujours le serveur des migrations | [§14](../Backend/selection/PERSISTANCE_SELECTION.md#14-révision-du-30122026--un-seul-processus-serveur) |
| Qu'est-ce qui vous ferait changer d'avis ? | Une base relationnelle qui échoue à la restauration via Compose, ou une mesure qui montre MongoDB à égalité sur les rôles et la sauvegarde | [§10](../Backend/selection/PERSISTANCE_SELECTION.md#10-conditions-de-révision) |

---

## 10. Lien avec le RNCP

| Compétence | Ce que cette défense montre |
|---|---|
| **C7** : architecture en composants autonomes et interopérables, choix défendu | La persistance est un composant à part (conteneur, réseau interne, rôle), joint par une simple `DATABASE_URL`. Le choix est défendu avec des preuves et révisé quand l'architecture a changé. Résumé dans [C7.md, Preuve 3](C7.md#preuve-3--composant-de-persistance) |
| **C14** : standards définis et analyse des contributions | La décision est devenue des règles que j'ai écrites dans [CODING_STANDARDS.md §2.2](../quality/CODING_STANDARDS.md#22-base-de-données-postgresql) (NOM-10 à NOM-14) et SEC-4 (requêtes paramétrées). Le code les respecte (contraintes nommées, migrations seules). La faiblesse de la relecture de #92 est dite (section 8) |
| **E2** : nouveaux usages au sein d'un SI existant | AREA relie des services existants sans les remplacer : il garde, pour chaque utilisateur, un accès délégué par service. La base le permet sans risque : une connexion par `(utilisateur, service)`, un jeton chiffré, une suppression avec le compte (S1, S5, S9). Voir [E2.md, Preuve 3](E2.md#preuve-3--intégration-sans-remplacer-le-si) |

---

## 11. Reproduire

PoC (PostgreSQL 16 sur le port 54329, utilisateur `poc_admin`, mot de passe `adminpw` ; voir le [README du PoC](../../persistence-poc/README.md)) :

```bash
cd persistence-poc
pip install "psycopg[binary]" pymongo cryptography
python3 run_poc.py postgres
python3 run_poc.py sqlite
python3 report.py
```

Pour S10, `PG_RESTART_CMD` doit contenir la commande de redémarrage, avec `pg_ctl ... -l <fichier>` : sans fichier de journal, le script attend indéfiniment la fin de la sortie du serveur.

Tests du serveur sur PostgreSQL 16 :

```bash
cd project/backend
npm ci
sh test/db/testPostgres.sh
```
