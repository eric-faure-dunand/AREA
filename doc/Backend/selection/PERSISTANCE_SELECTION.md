# Sélection de la persistance

## 1. Décision en bref

**PostgreSQL est retenu** comme base de données principale.

- **SQLite est écarté pour ce projet** : preuves pratiques à l'appui (section 6).
- **MongoDB n'a pas pu être testé** : la comparaison avec lui repose sur des hypothèses documentaires, pas sur des mesures. Le choix reste défendable, mais **cette réserve doit être levée en lançant le PoC MongoDB** avant la défense (section 10).

## 2. Besoin

Les données que le sujet demande de gérer, et ce que la base doit garantir :

| Donnée | Garantie attendue |
|---|---|
| Comptes (authentification locale) | Unicité de l'e-mail et de l'identifiant |
| Lien identité externe (OIDC) ↔ utilisateur local | Unicité du couple `(fournisseur, sub)`, rattachement à un seul compte |
| Abonnements et jetons OAuth 2.0 délégués | Un enregistrement par `(utilisateur, service)`, jetons non lisibles dans un dump, suppression avec le compte |
| Workflows (nœuds, condition, mapping) | Nombre de réactions **non borné** (jamais 4 comme maximum), relecture à l'identique |
| Événements détectés par les hooks | Marquage « déjà vu » **atomique**, même avec plusieurs processus |
| Exécutions (runs) | Agrégats exacts (nombre, échecs, durée), historique |
| Lancement | Via Docker Compose, données conservées après redémarrage |

Features du catalogue qui s'appuient sur la persistance : SEC-CRYPTO (jetons chiffrés), SYS-BACKUP (sauvegarde et restauration), ENG-RETRY (runs et étapes persistés). Le modèle de tables esquissé dans `PROJECT_MANAGEMENT.md` (sections 4.4 et 4.5) part d'une base relationnelle.

## 3. Technologies considérées

| Candidat | Famille | Pourquoi il est dans la comparaison |
|---|---|---|
| **PostgreSQL 16** | Relationnel avec colonnes JSONB | Données relationnelles et workflows semi-structurés dans un même moteur |
| **SQLite 3.53** | Relationnel embarqué (fichier) | Borne basse : zéro configuration |
| **MongoDB** | Documents | Un workflow est naturellement un document ; référence « NoSQL » |

## 4. Méthode

La grille de [PERSISTENCE_CANDIDATES.md](./PERSISTENCE_CANDIDATES.md) est appliquée : critères **éliminatoires** (oui / non), puis critères **pondérés** (note de 0 à 5, poids sur 100). Aucune note n'est donnée sans preuve (un scénario du PoC, ou une documentation).

**Écarts avec la méthode prévue, à connaître :**

| Règle prévue | Ce qui a été fait |
|---|---|
| Double notation par deux personnes | **Pas encore faite** : les notes ci-dessous sont une **proposition** à valider par deux membres |
| Notation de tous les critères | Seuls les critères mesurés par le PoC sont notés. P5.3, P5.4 et P7 à P10 exigent des sources documentaires non collectées (section 8) |
| PoC joué sur les trois candidats | **PostgreSQL et SQLite seulement**. MongoDB : non exécuté |
| Docker Compose pour le PoC | PostgreSQL a tourné en local, **hors conteneur** (pas de démon Docker disponible) |

## 5. Preuves du PoC

Environnement : PostgreSQL 16.15 (Ubuntu) et SQLite 3.53.1, sur la même machine, un script par scénario (`run_poc.py`), chaque scénario sur une base neuve. Tous les résultats ci-dessous sont dans `results/RESULTS.md`.

| Scénario | PostgreSQL | SQLite | MongoDB |
|---|---|---|---|
| **S1** Unicité : e-mail, identifiant, `(fournisseur, sub)`, connexion par `(utilisateur, service)` ; identité déjà liée non transférable | Réussi | Réussi | Non exécuté |
| **S2** Workflow de 6, 50 et 500 réactions stocké et relu à l'identique ; validation des règles | Réussi | Réussi | Non exécuté |
| **S3** Déduplication, 2 processus sur les mêmes 1000 événements : 1000 lignes, aucun doublon | Réussi (500 / 500 : vraie concurrence) | Réussi (1000 / 0 : unicité prouvée, peu d'entrelacement) | Non exécuté |
| **S4** API + worker, 2000 écritures chacun | 0 erreur | 0 erreur avec attente de verrou de 5 s ; **sans attente : « database is locked »** (3 erreurs côté API, 1975 côté worker) | Non exécuté |
| **S5** Jeton chiffré (AES-GCM applicatif) : absent du dump, altération d'un octet détectée (version, nonce, contenu, tag) | Réussi | Réussi | Non exécuté |
| **S6** Rôles à moindre privilège ; entrée malveillante `x'); DROP TABLE users;--` | Réussi : le rôle worker ne lit pas `users`, ne modifie pas `workflows` ; le rôle API ne supprime ni ne crée de table | Injection : réussi. **Pas de rôles** dans le moteur | Non exécuté |
| **S7** Agrégation sur 10 000 runs (résultats exacts) | 1,13 ms | 0,88 ms | Non exécuté |
| **S8** Sauvegarde puis restauration après destruction des données | 88 ms et 128 ms, jeton et workflow relus, droits conservés | 4 ms et 2 ms, relus | Non exécuté |
| **S9** Suppression d'un compte : identités, jetons, workflows, runs disparus | Réussi (cascade) | Réussi (cascade, `PRAGMA foreign_keys=ON` à chaque connexion) | Non exécuté |
| **S10** Données relues après redémarrage | Réussi (0,2 s) | Réussi | Non exécuté |

Les temps de PostgreSQL (serveur) et de SQLite (fichier local) ne sont **pas comparables** entre eux ; ils servent à vérifier l'ordre de grandeur.

## 6. Critères éliminatoires

| Critère | PostgreSQL | SQLite | MongoDB |
|---|---|---|---|
| **E1** Démarre via Docker Compose, données sur volume | **Non vérifié** (pas de Docker) | **Non vérifié** | Non exécuté |
| **E2** Refus atomique des doublons sous concurrence | Oui (S3) | Oui (S3) | Non exécuté |
| **E3** Workflow à nombre de réactions non borné | Oui (S2, jusqu'à 500) | Oui (S2) | Non exécuté |
| **E4** Accès concurrent de deux conteneurs | Oui entre deux processus (S4). Deux conteneurs : non testé | Deux **processus** : oui avec attente de verrou. Deux **conteneurs sur un volume partagé** : **non testé** | Non exécuté |
| **S1** Accès authentifié, base non exposée | Authentification par rôle : oui. Exposition réseau : non testée | **Non satisfait tel que formulé** : pas d'authentification dans le moteur (protégé seulement par les droits du fichier). Pas d'accès réseau par défaut | Non exécuté |
| **S2** Jeton chiffré côté application, dump illisible | Oui (S5) | Oui (S5) | Non exécuté |
| **S3** Requêtes paramétrées, injection sans effet | Oui (S6) | Oui (S6) | Non exécuté |

**Lecture** : PostgreSQL ne présente aucun « non » ; deux points (E1, exposition réseau) restent à vérifier avec Docker. SQLite n'échoue franchement à aucun critère, mais S1 est discutable et E4 non prouvé pour le cas réel (deux conteneurs). L'élimination de SQLite ne repose donc **pas** sur ces critères, mais sur la note pondérée.

## 7. Notation pondérée (proposition, à valider par double notation)

Seuls les critères mesurés sont notés. Poids de la grille de `PERSISTENCE_CANDIDATES.md`. Score = (note ÷ 5) × poids.

| Critère | Poids | PostgreSQL | SQLite | Justification (scénario) |
|---|---|---|---|---|
| P1 Modèle relationnel | 15 | 5 → 15 | 4 → 12 | Contraintes et cascades vérifiées sur les deux (S1, S9). SQLite impose d'activer les clés étrangères à chaque connexion |
| P2 Stockage des workflows | 10 | 4 → 8 | 3 → 6 | Relecture identique sur les deux jusqu'à 500 réactions (S2). PostgreSQL stocke un JSONB natif ; SQLite du texte. Interrogation du contenu des workflows non testée |
| P3 Intégrité et déduplication | 15 | 5 → 15 | 4 → 12 | Unicité atomique sur les deux (S3). Concurrence réelle observée seulement sur PostgreSQL |
| P4 Concurrence | 10 | 5 → 10 | 3 → 6 | Zéro erreur sur PostgreSQL. SQLite : un seul écrivain à la fois, erreurs sans attente de verrou (S4) |
| P5.1 Moindre privilège | 5 | 5 → 5 | 1 → 1 | Rôles testés sur PostgreSQL (S6). Aucun rôle sous SQLite |
| P5.2 Chiffrement | 5 | 3 → 3 | 2 → 2 | Chiffrement applicatif équivalent (S5). Chiffrement natif au repos et TLS non testés ; SQLite n'a pas d'accès réseau mais aucune option native |
| P5.5 Injection | 3 | 4 → 2,4 | 4 → 2,4 | Requêtes paramétrées sans effet (S6) |
| P6 Compatibilité avec les features | 10 | 4 → 8 | 4 → 8 | Sauvegarde et restauration, agrégations, suppression en cascade : OK sur les deux |
| **Total noté** | **73** | **66,4** | **49,4** | Soit 91 % et 68 % |

### Critères non notés (27 points)

P5.3 suivi des correctifs (4), P5.4 audit (3), P7 intégration avec la stack (8), P8 maturité (5), P9 simplicité (5), P10 licence (2). Ils demandent des sources documentaires (historique des vulnérabilités, version supportée, ORM, licences) qui **n'ont pas été collectées**. Ils sont à noter par l'équipe, avec leurs sources.

### Sensibilité : ces 27 points peuvent-ils changer le résultat ?

PostgreSQL a 17 points d'avance sur les 73 notés. Pour que SQLite le dépasse, il faudrait que sa note moyenne sur les 27 points restants dépasse celle de PostgreSQL d'environ **3,2 sur 5** (27 × écart ÷ 5 > 17). C'est peu plausible : SQLite peut gagner sur la simplicité (P9), pas sur la maturité ou l'intégration. **Le classement entre PostgreSQL et SQLite est donc stable.** Cette analyse ne dit rien de MongoDB, qui n'a aucune note.

La règle de départage de la grille (écart inférieur à 5 points) ne s'applique pas ici.

## 8. Comparaison documentée

### PostgreSQL

- **Pour** : toutes les garanties du besoin vérifiées en pratique ; rôles distincts pour l'API et le worker ; concurrence sans erreur ; JSONB pour les workflows ; outils de sauvegarde standards ; cascade pour la suppression de compte.
- **Contre** : un service de plus à déployer et à sauvegarder ; migrations à gérer ; mot de passe et rôles à provisionner (lien avec SEC-CRYPTO et la gestion des secrets).

### SQLite

- **Pour** : aucune infrastructure, sauvegarde triviale, très rapide en local.
- **Contre, démontrés** : un seul écrivain à la fois (« database is locked » sans attente de verrou), aucun rôle, protection limitée aux droits du fichier. **Contre, non démontrés** : le partage du fichier entre le serveur et le worker dans deux conteneurs. La documentation de SQLite met en garde contre les systèmes de fichiers réseau, point à vérifier si l'option est rouverte.
- **Rejeté pour ce projet** parce que le serveur API et le worker de hooks sont deux conteneurs qui écrivent en même temps, et que le sujet insiste sur la sécurité : pas de moindre privilège possible. Il n'est pas « mauvais en général ».

### MongoDB

- **Aucune mesure.** Ce qui suit vient du raisonnement et de la documentation, pas du PoC.
- **Pour (hypothèse)** : un workflow s'y stocke tel quel ; index uniques disponibles.
- **Contre (hypothèses à vérifier)** : pas de clés étrangères ni de cascade (la suppression de compte devient applicative, code écrit mais non testé) ; transactions multi-documents subordonnées à un déploiement en replica set ; données surtout relationnelles (comptes, identités, abonnements).
- **Écarté provisoirement pour ce projet**, parce que la majorité des données est relationnelle et que le PoC relationnel couvre tout le besoin. **Cette conclusion n'est pas prouvée** et doit être confirmée ou infirmée par `python3 run_poc.py mongo`.

## 9. Choix final : PostgreSQL

**Raisons**
1. C'est le seul candidat mesuré qui couvre **tout** le besoin sans réserve connue : unicité atomique sous vraie concurrence, rôles à moindre privilège, workflows jusqu'à 500 réactions, cascade de suppression, sauvegarde et restauration vérifiées.
2. Il s'accorde avec l'architecture à deux processus (API et worker) et avec les features retenues (SEC-CRYPTO, SYS-BACKUP, ENG-RETRY). **Révisé le 30/12/2026** : l'architecture n'a plus qu'un processus serveur au MVP ; voir la [section 14](#14-révision-du-30122026--un-seul-processus-serveur).
3. L'avance sur SQLite (91 % contre 68 % sur les critères mesurés) ne dépend pas des critères non notés.

**Alternatives rejetées pour ce projet** : SQLite (concurrence et sécurité, section 8) ; MongoDB (non prouvé, section 8).

**Compromis acceptés** : un conteneur de plus, des migrations, des identifiants de base à gérer.

## 10. Conditions de révision

Cette décision est **à réviser** (par un ADR qui remplace celui-ci) si l'une de ces vérifications change le tableau :

| Vérification à faire | Effet possible |
|---|---|
| Lancer `run_poc.py mongo` : un scénario éliminatoire (E2, E3, E4, S2, S3) échoue, ou MongoDB égale PostgreSQL | Si MongoDB échoue : le rejet est alors prouvé. Si MongoDB égale PostgreSQL : noter MongoDB et revoir |
| Démarrer PostgreSQL via Docker Compose (E1) avec une image officielle | Si impossible : revoir la décision |
| Vérifier que la base n'est pas exposée hors du réseau interne (S1) | Si exposée par défaut : corriger la configuration |
| Noter P5.3, P5.4, P7 à P10 avec leurs sources, par deux membres | Compléter la notation |

## 11. Affirmations défendables en direct

Chaque ligne est une affirmation de ce document et la commande qui la reproduit (voir `poc/persistence/README.md` pour l'installation).

| Affirmation | Commande ou scénario |
|---|---|
| Aucun doublon d'événement avec 2 processus | `python3 run_poc.py postgres` (S3) |
| Workflow de 500 réactions relu à l'identique | S2 |
| SQLite échoue sans attente de verrou | `python3 run_poc.py sqlite` (S4, section « timeout=0 ») |
| Le rôle worker ne peut pas lire `users` | S6 sur PostgreSQL |
| Le dump ne montre pas le jeton, l'altération est détectée | S5 |
| Restauration après destruction des données | S8 |
| Suppression d'un compte supprime ses jetons | S9 |
| Tous les résultats | `python3 report.py` puis `results/RESULTS.md` |

## 12. Conséquences pour le projet

- Le modèle de persistance de `PROJECT_MANAGEMENT.md` (sections 4.4 et 4.5) est cohérent avec ce choix.
- Les migrations et le schéma sont à écrire avec un outil de migration (à choisir avec le back-end).
- Le conteneur PostgreSQL, ses rôles (API, worker), ses sauvegardes et la clé de chiffrement des jetons sont à intégrer dans `DEPLOYMENT.md` et dans les tâches SYS-BACKUP et SEC-CRYPTO. **Révisé le 30/12/2026** : un seul rôle applicatif, `area_server`, et un superutilisateur réservé aux migrations ([section 14](#14-révision-du-30122026--un-seul-processus-serveur)).
- L'encodage doit être UTF-8 (observé pendant le PoC : une base sans UTF-8 renvoie des octets au lieu de texte).
- Un ADR doit consigner cette décision (ENG-ADR), avec SQLite et MongoDB comme alternatives.

## 13. Limites du PoC

- Pas de test via Docker Compose, pas de test de deux conteneurs partageant un volume.
- MongoDB non exécuté.
- Pas de TLS, pas de charge soutenue, pas de volumétrie réaliste, pas d'audit de base.
- Un seul poste, une seule exécution finale ; les temps sont indicatifs.
- La logique de validation et de chiffrement est dans l'application, donc identique pour tous les candidats : elle ne les départage pas.

## 14. Révision du 30/12/2026 : un seul processus serveur

Ce document a été écrit quand l'architecture prévoyait **deux processus** : l'API et un worker de hooks. Au MVP, l'équipe a retenu un **monolithe modulaire seul** : les hooks tournent dans le processus du serveur ([ARCHITECTURE.md §5](../../architecture/ARCHITECTURE.md#5-décision--pas-de-worker-séparé-au-mvp), [ADR-008](../../architecture/decisions/ADR-008-workflow-engine.md)). Les sections 1 à 12 restent telles qu'elles ont été décidées ; cette section dit ce que la révision change.

| Élément de la décision | Avant | Après la révision | Conséquence sur le choix |
|---|---|---|---|
| Écrivains concurrents | API et worker, deux conteneurs | Un processus serveur, mais plusieurs requêtes et les hooks écrivent en même temps | La concurrence reste un besoin : unicité atomique des occurrences (S3) et écritures concurrentes (S4) restent nécessaires |
| Rôles de base | Un rôle pour l'API, un pour le worker (S6) | `area_server` pour le serveur (lecture et écriture des lignes, aucun droit sur le schéma) et le superutilisateur pour `migrate` ([project/database](../../../project/database/README.md#rôles)) | Le moindre privilège ne sépare plus l'API des hooks, mais il sépare toujours le serveur des migrations |
| Rejet de SQLite (section 8) | « deux conteneurs qui écrivent en même temps » et pas de rôles | Un seul conteneur écrit, mais pas de rôles pour séparer les migrations, et un seul écrivain à la fois | **Le rejet tient**, pour une raison plus étroite : la sécurité et les écritures concurrentes du serveur, plus le partage du fichier entre deux conteneurs |

**PostgreSQL reste le bon choix** : unicité atomique, JSONB pour les workflows, cascade de suppression, sauvegarde et restauration vérifiées ne dépendaient pas du nombre de processus. Si le module `hooks` repasse un jour dans un processus séparé, un second rôle pourra être ajouté sans changer de base.

