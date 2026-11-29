# Persistance : technologies candidates et grille de critères

## 1. Données à gérer et exigences qui en découlent

| Donnée demandée par le sujet | Ce que la persistance doit permettre |
|---|---|
| **Comptes utilisateurs** (authentification locale) | Unicité de l'identifiant et de l'email, stockage d'un hash de mot de passe |
| **Lien identité externe (OIDC) ↔ utilisateur local** | Unicité du couple (fournisseur, `sub`) et rattachement à un compte ; ce lien doit être **documenté** |
| **Abonnements aux services** | Relation utilisateur ↔ service, état de la connexion |
| **Credentials délégués (OAuth 2.0)** pour les hooks | Stockage de jetons sensibles utilisables sans client ouvert ; **cycle de vie documenté** (obtention, rafraîchissement, révocation, suppression) |
| **Workflows** : nœuds, condition, mapping des données | Structure arborescente ou chaînée de **longueur non bornée** : le modèle **ne doit pas fixer 4 comme maximum** de nœuds de réaction ; validation à l'enregistrement |
| **Identification et persistance des événements détectés** | Marquer un événement comme déjà vu, de façon **atomique**, pour ne pas le traiter indéfiniment comme nouveau |
| **Modèle de persistance et structures de données** | Documentés et **justifiés au rendu final** |
| **Lancement via Docker Compose** | Image officielle, démarrage reproductible sans étape manuelle, données conservées entre redémarrages |

### Features du catalogue qui touchent la persistance (si elles sont choisies)

| Feature | Impact sur le choix |
|---|---|
| **SEC-CRYPTO** | Les jetons doivent être chiffrés au repos avec un chiffrement authentifié ; un dump de base ne doit pas les révéler ; un jeton altéré doit être détecté |
| **SEC-GDPR** | Inventaire des données, export, suppression complète d'un compte (y compris les jetons), rétention techniquement appliquée |
| **SYS-BACKUP** | Sauvegardes horodatées hors du conteneur, restauration par une commande |
| **SYS-OBS** | Magasin unique d'enregistrements d'exécution, jamais réécrits, interrogeable pour des métriques (nombre de runs, taux d'échec, durées) |
| Autres à surveiller | ENG-RETRY (dead letter), AI-REVIEW (runs suspendus survivant à un redémarrage), ENG-ADMIN (audit), ENG-ASYNC (travail en attente) |

## 2. Technologies candidates

| Candidat | Famille | Raison de sa présence |
|---|---|---|
| **PostgreSQL** | Relationnel avec colonnes JSON (JSONB) | Données fortement relationnelles (comptes, identités, abonnements) et workflows semi-structurés dans un même moteur |
| **MongoDB** | Documents | Le workflow se représente naturellement comme un document ; référence de l'approche « NoSQL » |
| **SQLite** | Relationnel embarqué (fichier) | Zéro configuration ; sert de **borne basse** pour mesurer ce que coûte la simplicité |

Les affirmations de cette section et de la suivante sont des **hypothèses à vérifier par PoC**, pas des résultats.

### Hypothèses à tester

| Candidat | À vérifier en PoC |
|---|---|
| PostgreSQL | Contrainte d'unicité sous concurrence ; rôle à moindre privilège ; usage de JSONB avec validation à l'enregistrement ; sauvegarde et restauration par une commande |
| MongoDB | Index unique sous concurrence ; disponibilité des transactions multi-documents selon le mode de déploiement (un déploiement simple n'est pas forcément équivalent à un replica set) ; authentification activée par défaut dans l'image ; risque d'injection par opérateurs si les entrées ne sont pas validées ; conditions de licence |
| SQLite | Accès concurrent par le serveur **et** le worker (conteneurs distincts) via un volume partagé ; absence d'authentification propre au moteur (la protection repose sur les droits du fichier) ; verrouillage en écriture |

## 3. Grille de critères

### 3.1 Critères éliminatoires (oui / non)

Un seul « non » élimine le candidat. Chaque « oui » ou « non » cite sa preuve.

| ID | Critère éliminatoire | Preuve attendue |
|---|---|---|
| **E1** | Démarre via **Docker Compose** à partir d'une image officielle, sans étape manuelle, avec persistance sur volume | Fichier Compose du PoC et démarrage à froid réussi |
| **E2** | Refuse **atomiquement un doublon** (unicité) sous accès concurrent, pour la déduplication des événements | Test : 2 clients insèrent le même événement en parallèle, une seule insertion réussit |
| **E3** | Représente un workflow avec **un nombre de nœuds de réaction non borné** (test avec au moins 6) | Enregistrement et relecture d'un workflow de 6 réactions plus une condition |
| **E4** | Accepte l'accès **concurrent de deux conteneurs** (serveur API + worker de hooks) sans corruption ni blocage durable | Test de charge simple avec écritures simultanées |
| **S1** | **Accès authentifié** et base **non exposée** hors du réseau interne Compose par défaut | Compose du PoC : aucun port publié, connexion refusée sans identifiants |
| **S2** | Un **jeton chiffré côté application** (chiffrement authentifié) est stockable et relisible, et un dump ne montre que du chiffré | Dump de la base contenant uniquement du texte chiffré ; un octet modifié est détecté |
| **S3** | Les accès se font par **requêtes paramétrées ou validées** ; aucune construction de requête par concaténation d'entrées utilisateur | Revue du code d'accès du PoC et un test d'injection simple |

### 3.2 Critères pondérés (total 100)

Notation de **0 à 5** par critère ; score = (note ÷ 5) × poids. Les poids sont une **proposition à valider en planning** avant de noter, pour éviter de les ajuster ensuite en faveur d'un candidat.

| ID | Critère | Poids | Ce qui est mesuré |
|---|---|---|---|
| P1 | Adéquation au modèle de données relationnel (comptes, identités, abonnements, jetons) | 15 | Clés étrangères, contraintes, intégrité référentielle |
| P2 | Stockage et validation des workflows | 10 | Représentation d'une structure imbriquée, évolution de la définition (versions) |
| P3 | Intégrité et déduplication des événements | 15 | Unicité, transactions, reprise cohérente après crash |
| P4 | Concurrence et transactions | 10 | Comportement avec API + worker, verrouillage |
| **P5** | **Sécurité (pondérée)** | **20** | Détail ci-dessous |
| P6 | Compatibilité avec les features candidates | 10 | Sauvegarde et restauration, suppression et export de données, agrégations pour les métriques, rétention |
| P7 | Intégration avec la stack (serveur Python, migrations) | 8 | Pilote, ORM, outil de migration, génération du schéma |
| P8 | Maturité, documentation, communauté | 5 | Version stable, documentation, ressources |
| P9 | Simplicité d'exploitation et prise en main de l'équipe | 5 | Temps pour obtenir le PoC, compétences existantes |
| P10 | Licence et coût | 2 | Compatibilité avec un projet scolaire et la distribution |

#### Détail de P5 : sécurité (20 points)

| ID | Sous-critère | Poids | Ce qui est mesuré |
|---|---|---|---|
| P5.1 | Moindre privilège | 5 | Rôles distincts (lecture, écriture, administration) pour l'API et le worker |
| P5.2 | Chiffrement au repos et en transit | 5 | Options du moteur (en plus du chiffrement applicatif de S2), chiffrement TLS de la connexion |
| P5.3 | Suivi des correctifs de sécurité | 4 | Historique des vulnérabilités, cadence des correctifs, support de la version retenue |
| P5.4 | Audit et traçabilité | 3 | Journalisation des accès et des modifications sensibles |
| P5.5 | Résistance à l'injection | 3 | Facilité d'écrire des accès sûrs, surface d'attaque du langage de requête |

### 3.3 Règles de notation

- Aucune note sans **preuve** : lien vers le code du PoC, un résultat ou une documentation officielle.
- Chaque note est donnée par **deux personnes** différentes, puis discutée ; les écarts de 2 points ou plus sont justifiés par écrit.
- Les poids ne changent pas après le début de la notation, sauf décision documentée.
- Si deux candidats ont moins de 5 points d'écart, le critère de départage est **P3** (intégrité et déduplication), puis **P5** (sécurité).

## 4. Tableau de synthèse (à remplir après le PoC)

| Critère | Poids | PostgreSQL | MongoDB | SQLite |
|---|---|---|---|---|
| E1 à E4, S1 à S3 (éliminatoires) | oui / non | _[oui/non]_ | _[oui/non]_ | _[oui/non]_ |
| P1 | 15 | | | |
| P2 | 10 | | | |
| P3 | 15 | | | |
| P4 | 10 | | | |
| P5 (P5.1 à P5.5) | 20 | | | |
| P6 | 10 | | | |
| P7 | 8 | | | |
| P8 | 5 | | | |
| P9 | 5 | | | |
| P10 | 2 | | | |
| **Total** | **100** | | | |

## 5. Plan de PoC

Chaque PoC s'exécute pour les **trois candidats**, avec les **mêmes scénarios**, via Docker Compose. Le code d'exploration est committé et sert de preuve.

| PoC | Scénario | Critères concernés | Critère de réussite |
|---|---|---|---|
| PoC-1 | Démarrage à froid via Docker Compose avec volume | E1, S1 | Base accessible par le serveur seulement, données conservées après redémarrage |
| PoC-2 | Déduplication : 2 clients insèrent le même événement 1 000 fois en parallèle | E2, P3, P4 | Exactement une insertion par événement, aucune erreur non gérée |
| PoC-3 | Workflow de 6 réactions + 1 condition : enregistrement, relecture, validation d'une référence invalide | E3, P2 | Workflow identique à la relecture ; référence invalide refusée |
| PoC-4 | Écritures simultanées par serveur API et worker | E4, P4 | Pas de corruption, pas de blocage durable |
| PoC-5 | Stockage d'un jeton chiffré (AEAD), lecture du dump, modification d'un octet | S2, P5.2 | Le dump ne montre que du chiffré ; l'altération est détectée |
| PoC-6 | Accès avec rôle à moindre privilège, tentative d'accès sans identifiants, test d'injection simple | S1, S3, P5.1, P5.5 | Accès refusé sans droits, requête malveillante sans effet |
| PoC-7 | Sauvegarde horodatée puis restauration après destruction de données | P6 | Restauration par une commande, produit fonctionnel sur les données précédentes |
| PoC-8 | Requête d'agrégation : nombre de runs, taux d'échec, durée moyenne sur 10 000 enregistrements | P6 | Résultat correct en temps raisonnable (seuil noté avant l'essai) |

Tâches du plan :

| ID | Tâche | Responsable | Sprint | Pts |
|---|---|---|---|---|
| T1 | Valider les candidats, les poids et les seuils des PoC en planning | Eric | 0 | 1 |
| T2 | Écrire les PoC-1 à PoC-4 pour les trois candidats | Hilal | 0 | 5 |
| T3 | Écrire les PoC-5 à PoC-8 pour les trois candidats | Ana | 0 | 5 |
| T4 | Noter (double notation), remplir la synthèse et rédiger le document de sélection | Soha | 0 | 3 |
| T5 | Consigner le choix dans un ADR (alternatives rejetées pour ce projet) | Florent | 0 | 2 |

## 6. Honnêteté de la comparaison

- Les hypothèses de la section 3 sont des **points à tester**, pas des conclusions. Un candidat n'est pas écarté « par réputation ».
- Les alternatives rejetées le sont **pour ce projet** (contraintes de l'équipe, du sujet et de la stack), pas déclarées mauvaises en général.
- Les résultats d'un PoC raté ou contradictoire sont conservés dans le document de sélection : ils alimentent le post-mortem.
- Tout membre doit pouvoir expliquer ce que serait le produit avec un candidat rejeté (utile pour la défense et pour ENG-ADR si elle est retenue).
