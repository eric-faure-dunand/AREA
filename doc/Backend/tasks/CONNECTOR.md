# Plan des tâches : connecteurs (services, Actions, REActions)

## 1. Objectif

Chaque connecteur prévu a ses tâches dans le plan, et les seuils pour 5 membres (M = 5) sont couverts :

| Seuil du sujet | Valeur requise | Valeur planifiée |
|---|---|---|
| Services S | S ≥ 1 + M = **6** | **6** (GitHub, Discord, Google, Instagram, Open-Meteo, NASA) |
| Dont via OAuth2 | au moins la moitié, soit **3** | **4** (GitHub, Discord, Google, Instagram) |
| Actions + REActions | A + R ≥ 2M + 2 = **12** | **21** (14 Actions, 7 REActions) |

Le sujet précise que les Services, Actions et REActions disponibles sont **déclarés par le serveur et exposés aux clients** (pas de catalogue codé en dur) : les tâches CX-1 et CX-2 le garantissent. Les seuils se comptent sur le **client le moins complet** (voir CX-10).

## 2. Conventions

- Points en story points (Fibonacci), à recalibrer en planning. Sprints : S1 à S3 = semaines 2 à 4 (MVP à la fin de S3) ; F = phase Final.
- Une dépendance « base » désigne une tâche de la base commune (moteur de workflow, hooks et worker, modèle de runs, Docker Compose, CI).
- Les identifiants de composants (`github_issue_opened`…) viennent de [ACTIONS_REACTIONS.md](./ACTIONS_REACTIONS.md) ; ce sont des **identifiants proposés, pas un contrat d'API**. Les paramètres et clés publiées sont confirmés avec les API réelles à l'implémentation, et chaque clé publiée est déclarée par le type de nœud (exigence du sujet).
- Les Actions sont détectées par **polling avec curseur persisté et déduplication** (les webhooks exigent une URL publique, peu pratique en local).
- Chaque tâche de composant inclut : déclaration dans le catalogue, implémentation, test avec le service simulé (CX-4), et une ligne dans la doc.

## 3. Tâches transverses

| ID | Tâche | Pts | Responsable | Sprint | Dépend de |
|---|---|---|---|---|---|
| CX-1 | **Contrat de connecteur** : interface commune (déclarer Actions, REActions, paramètres, clés publiées ; détecter ; exécuter) et enregistrement au démarrage | 3 | Eric | S2 | Base : moteur, AD-2 |
| CX-2 | **Catalogue de découverte** (`about.json`) généré depuis les connecteurs enregistrés, sans second catalogue codé en dur | 2 | Hilal | S2 | CX-1, TD-10 |
| CX-3 | **Flux OAuth2 générique** : autorisation, `state`, redirection, stockage du jeton chiffré, rafraîchissement, état « à reconnecter » | 5 | Ana | S2 | SC-2, SC-3, base : authentification |
| CX-4 | **Services simulés** (un par service) pour les tests et la démonstration de secours | 3 | Soha | S3 | CX-1 |
| CX-5 | **Écran web de souscription** : liste des services lue dans le catalogue, bouton de connexion OAuth2, état de la connexion | 3 | Florent | S3 | CX-2, CX-3, base : client web |
| CX-6 | **Mobile** : affichage des services et de leur état de connexion, lecture du catalogue | 2 | Hilal | S3 | CX-2, base : client mobile |
| CX-7 | **Test de cohérence** : le catalogue, l'OpenAPI et ce que les deux clients offrent ne divergent pas | 2 | Florent | S3 | CX-2, base : OpenAPI |
| CX-8 | **Documentation des connecteurs** : catalogue, configuration de chaque application OAuth chez son fournisseur (lien avec RM-9) | 2 | Ana | F | Tous les connecteurs |
| CX-9 | **Workflow de démonstration à 4 réactions** + enregistrement de secours (voir section 5) | 2 | Soha | F | GitHub, Discord, Google |
| CX-10 | **Vérification des seuils** sur le client le moins complet : recompter S, OAuth2 et A + R sur ce qui fonctionne réellement | 1 | Soha | S3 puis F | Tous |
| | **Sous-total transverse** | **25** | | | |

## 4. Tâches par service

### 4.1 GitHub (OAuth2) · responsable Eric · 13 pts

| ID | Tâche | Type | Pts | Sprint | Dépend de |
|---|---|---|---|---|---|
| GH-0 | Service : application OAuth chez GitHub, portées, sélection des dépôts, déclaration au catalogue | Service | 2 | S2 | CX-1, CX-3 |
| GH-1 | `github_issue_opened` | Action | 2 | S2 | GH-0 |
| GH-2 | `github_comment_on_issue_or_pr` | REAction | 2 | S3 | GH-0 |
| GH-3 | `github_review_requested` | Action | 2 | S3 | GH-0 |
| GH-4 | `github_pull_request_merged` | Action | 2 | F | GH-0 |
| GH-5 | `github_issue_assigned_to_me` | Action | 1 | F | GH-1 |
| GH-6 | `github_create_issue` | REAction | 2 | F | GH-0 |

### 4.2 Discord (OAuth2 et bot) · responsable Florent · 9 pts

| ID | Tâche | Type | Pts | Sprint | Dépend de |
|---|---|---|---|---|---|
| DC-0 | Service : application Discord, autorisation du webhook en OAuth2, **étude de faisabilité du bot** pour la détection de messages | Service | 3 | S2 | CX-1, CX-3 |
| DC-1 | `discord_send_message` | REAction | 2 | S2 | DC-0 |
| DC-2 | `discord_message_posted` | Action | 3 | F | DC-0 (bot) |
| DC-3 | `discord_message_mentions_me` | Action | 1 | F | DC-2 |

### 4.3 Google : Gmail et Calendar (OAuth2) · responsable Ana · 11 pts

Un seul service et un seul compte OAuth2, conformément à la sélection.

| ID | Tâche | Type | Pts | Sprint | Dépend de |
|---|---|---|---|---|---|
| GG-0 | Service : projet Google, écran de consentement, portées, utilisateurs de test, déclaration au catalogue | Service | 3 | F | CX-1, CX-3 |
| GG-1 | `google_gmail_message_received` | Action | 2 | F | GG-0 |
| GG-2 | `google_gmail_send_message` | REAction | 2 | F | GG-0 |
| GG-3 | `google_calendar_create_event` | REAction | 2 | F | GG-0 |
| GG-4 | `google_calendar_event_approaching` | Action | 2 | F | GG-0 |

### 4.4 Instagram (OAuth2) · responsable Hilal · 12 pts

| ID | Tâche | Type | Pts | Sprint | Dépend de |
|---|---|---|---|---|---|
| IG-0 | Service : application Meta, compte professionnel testeur, portées, déclaration au catalogue | Service | 3 | F | CX-1, CX-3 |
| IG-1 | `instagram_post_published` | Action | 2 | F | IG-0 |
| IG-2 | `instagram_comment_received` | Action | 2 | F | IG-0 |
| IG-3 | `instagram_publish_photo` (image JPEG publique par URL) | REAction | 3 | F | IG-0 |
| IG-4 | `instagram_reply_to_comment` | REAction | 2 | F | IG-2 |

### 4.5 Météo, Open-Meteo (sans compte) · responsable Soha · 4 pts

| ID | Tâche | Type | Pts | Sprint | Dépend de |
|---|---|---|---|---|---|
| WE-0 | Service : lecture seule sans clé, paramètres de lieu, déclaration au catalogue | Service | 1 | F | CX-1 |
| WE-1 | `weather_rain_forecast` | Action | 2 | F | WE-0 |
| WE-2 | `weather_temperature_below_threshold` | Action | 1 | F | WE-0 |

### 4.6 NASA, APOD (clé d'API côté serveur) · responsable Soha · 4 pts

La clé d'API NASA est un **secret serveur** : elle passe par la configuration de l'environnement, jamais par un fichier commité.

| ID | Tâche | Type | Pts | Sprint | Dépend de |
|---|---|---|---|---|---|
| NA-0 | Service : clé d'API en variable d'environnement, déclaration au catalogue | Service | 1 | F | CX-1 |
| NA-1 | `nasa_apod_published` | Action | 2 | F | NA-0 |
| NA-2 | `nasa_apod_image_published` | Action | 1 | F | NA-0 |

## 5. Workflows visés

| Moment | Workflow | Composants |
|---|---|---|
| **MVP** (trigger, au moins 2 réactions, 1 condition) | Issue ouverte → condition sur le dépôt → message Discord et commentaire GitHub | GH-1, DC-1, GH-2 |
| **Final** (au moins 4 réactions) | Review demandée → condition sur `base_branch` (par exemple `prod`) → message Discord, mail au reviewer, créneau d'agenda, commentaire GitHub avec le lien de l'événement | GH-3, DC-1, GG-2, GG-3, GH-2 |

Le premier workflow n'utilise que GitHub et Discord : il évite de dépendre de Google et d'Instagram au MVP. Les autres workflows d'exemple (NASA vers Instagram, météo vers Discord) sont décrits dans [ACTIONS_REACTIONS.md](./ACTIONS_REACTIONS.md), et leur suivi dans l'issue #5.

## 6. Totaux et charge

| Service | Points | Responsable |
|---|---|---|
| GitHub | 13 | Eric |
| Discord | 9 | Florent |
| Google | 11 | Ana |
| Instagram | 12 | Hilal |
| Open-Meteo | 4 | Soha |
| NASA | 4 | Soha |
| Transverse (CX) | 25 | Voir ci-dessous |
| **Total** | **78** | |

| Membre | Tâches | Points |
|---|---|---|
| Eric | CX-1, GitHub | 16 |
| Ana | CX-3, CX-8, Google | 18 |
| Florent | CX-5, CX-7, Discord | 14 |
| Soha | CX-4, CX-9, CX-10, Open-Meteo, NASA | 14 |
| Hilal | CX-2, CX-6, Instagram | 16 |
| **Total** | | **78** |

| Sprint | Points | Contenu |
|---|---|---|
| S2 | 19 | CX-1, CX-2, CX-3, GH-0, GH-1, DC-0, DC-1 |
| S3 (MVP) | 15 | GH-2, GH-3, CX-4 à CX-7, CX-10 (première passe) |
| F | 44 | Le reste des connecteurs, CX-8, CX-9, CX-10 |

Avec la base commune exclue, la charge cumulée (features, README, documentation technique, connecteurs) est d'environ **49 à 52 points d'effort par membre**, estimation à recalculer avec la vélocité mesurée au Sprint 1.

## 7. Risques

| Risque | Conséquence | Atténuation |
|---|---|---|
| **Aucune marge sur S** : 6 services pour un minimum de 6 | Si un service n'est pas livré sur le client le moins complet, S < 6 | Décider en planning si un **7e service** de réserve est planifié ; Instagram est le plus fragile (compte professionnel, application en mode test) |
| Discord : la détection de messages exige un **bot** | Deux Actions peuvent être inaccessibles | DC-0 inclut l'étude de faisabilité ; ne pas compter DC-2 et DC-3 si elles ne marchent pas. A + R resterait à 19, au-dessus de 12 |
| Google en mode test : les jetons de rafraîchissement peuvent expirer en quelques jours | Hooks en échec en démonstration | Utilisateurs de test, procédure de reconnexion, jeton récent le jour de la défense |
| Instagram : compte professionnel et testeur autorisé nécessaires | Connecteur bloqué | Créer le compte de test en S2 pour le trouver tôt |
| Limites de débit des API en polling | Événements manqués ou refus | Intervalles raisonnables, cache des réponses, services simulés (CX-4) pour les tests |
| **Démonstrations qui dépendent de tiers** | Échec en direct | Enregistrement de secours (CX-9) |
| Charge concentrée en phase Final (44 points) | Connecteurs inachevés | Livrer au moins 6 services dès que possible, par ordre de risque croissant |
| Un jeton ou une clé qui fuit dans les journaux | Faille de sécurité | Filtre de journalisation commun (SC-7) ; clé NASA en variable d'environnement |
