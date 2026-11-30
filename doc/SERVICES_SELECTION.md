# Sélection des services

Issue #3. Ce document fixe la liste des services proposés par AREA et le besoin réel auquel chacun répond.

## 1. Ce que demande le sujet

- **S ≥ 1 + M** : avec 5 membres, **au moins 6 services**, disponibles sur **les deux clients** (les comptes se font sur le client le moins complet).
- **Au moins la moitié** de ces services demandent à l'utilisateur d'accorder l'accès via **OAuth2**.
- Un service choisi seulement pour atteindre le compte, sans usage concret, n'est pas valorisé : la valeur d'un connecteur est le **vrai cas d'usage** qu'il permet.
- Le sujet conseille des services que l'équipe utilise elle-même : ils seront testés plus souvent et la démonstration sera meilleure.

## 2. Sélection retenue

| # | Service | Accès | Besoin réel |
|---|---|---|---|
| 1 | **GitHub** | OAuth2 | Suivre ce qui se passe sur ses dépôts sans surveiller GitHub en permanence |
| 2 | **Discord** | OAuth2 | Recevoir les alertes là où l'équipe discute déjà |
| 3 | **Google** (Gmail + Google Calendar) | OAuth2 | Ne pas rater un mail important ni une échéance |
| 4 | **Instagram** | OAuth2 | Publier ou réagir automatiquement sur son compte sans ouvrir l'application |
| 5 | **Météo** (Open-Meteo) | Aucun | Être prévenu d'un changement de météo qui a un impact sur sa journée |
| 6 | **NASA** (photo astronomique du jour) | Clé d'API | Recevoir chaque jour une photo de l'espace et la partager |

**Vérification :**

- 6 services ≥ 1 + 5 = 6.
- 4 services OAuth2 sur 6 ≥ 3 (la moitié). La marge d'un service OAuth2 couvre le risque qu'un connecteur ne puisse pas être livré (section 5).

Les noms et paramètres exacts des Actions et REActions sont définis dans #4. Les pistes ci-dessous servent de point de départ.

## 3. Détail par service

### 3.1 GitHub (OAuth2)

- **Pourquoi :** c'est l'outil quotidien de toute l'équipe ; le projet AREA lui-même vit sur GitHub, ce qui donne des données réelles pour tester et pour la démonstration.
- **Cas d'usage :** être prévenu quand une review est demandée, quand une issue est assignée, quand une PR est mergée.
- **Pistes d'Actions :** nouvelle issue sur un dépôt ; issue assignée à moi ; review demandée ; PR mergée.
- **Pistes de REActions :** créer une issue ; commenter une issue ou une PR.

### 3.2 Discord (OAuth2)

- **Pourquoi :** l'équipe communique déjà sur Discord ([tools.md](Orga/tools.md#communication--discord)).
- **Cas d'usage :** recevoir dans un salon le résultat d'un workflow (mail important, PR mergée, photo du jour).
- **Pistes d'Actions :** nouveau message dans un salon ; message qui mentionne l'utilisateur.
- **Pistes de REActions :** envoyer un message (texte ou image) dans un salon.
- **Accès :** l'envoi passe par l'autorisation OAuth2 `webhook.incoming`, avec laquelle l'utilisateur choisit lui-même le salon. La détection des messages demande en plus un bot Discord (voir section 5).

### 3.3 Google : Gmail et Google Calendar (OAuth2)

Gmail et Google Calendar partagent le même compte et la même autorisation OAuth2 : ils forment **un seul service**. Le même compte Google peut aussi servir de fournisseur OIDC pour se connecter à AREA ; les deux usages restent séparés (OIDC pour l'identité, OAuth2 pour l'accès aux données).

- **Pourquoi :** les mails importants (école, stage, administration) et les échéances sont les deux choses qu'un étudiant ne doit pas rater.
- **Cas d'usage :** un mail d'un expéditeur donné arrive → alerte Discord ; une échéance approche → rappel.
- **Pistes d'Actions :** nouveau mail (filtre sur l'expéditeur ou l'objet) ; événement du calendrier qui commence dans X minutes.
- **Pistes de REActions :** envoyer un mail ; créer un événement dans le calendrier.

### 3.4 Instagram (OAuth2)

- **Pourquoi :** réseau utilisé au quotidien par l'équipe ; il permet des intégrations visibles et ludiques, qui rendent la démonstration plus parlante.
- **Cas d'usage :** publier automatiquement la photo de l'espace du jour (NASA) ; être prévenu sur Discord d'un nouveau commentaire sur un de ses posts.
- **Pistes d'Actions :** nouveau post publié sur mon compte ; nouveau commentaire sur un de mes posts.
- **Pistes de REActions :** publier une photo avec une légende ; répondre à un commentaire.
- **Accès :** « Instagram API with Instagram Login ». Il faut un compte **professionnel** (Créateur ou Business) : un compte personnel se convertit gratuitement en compte Créateur depuis les réglages d'Instagram. Pas besoin de page Facebook.

### 3.5 Météo : Open-Meteo (sans compte)

- **Pourquoi :** la météo change concrètement l'organisation d'une journée (trajet, sortie).
- **Cas d'usage :** pluie prévue demain matin → message Discord pour prévoir le trajet.
- **Pistes d'Actions :** pluie prévue dans les prochaines heures ; température sous un seuil.
- **Choix de l'API :** Open-Meteo est gratuite, sans clé ni compte : aucun secret à gérer.

### 3.6 NASA : Astronomy Picture of the Day (clé d'API)

- **Pourquoi :** une photo de l'espace commentée par un astronome, publiée chaque jour : un contenu de qualité à recevoir ou à partager sans effort.
- **Cas d'usage :** chaque jour, la nouvelle photo est envoyée sur Discord et publiée sur Instagram avec son titre en légende.
- **Pistes d'Actions :** nouvelle photo du jour publiée (clés publiées : titre, image, explication, date).
- **Accès :** clé d'API gratuite, propre à l'application (pas de compte utilisateur). La clé est un secret du serveur.

## 4. Alternatives écartées

| Service | Pourquoi il n'a pas été retenu |
|---|---|
| **Outlook / Microsoft 365** | Utilisé à Epitech, mais un compte d'établissement peut bloquer les applications externes : risque fort pour la démonstration |
| **Slack** | L'équipe utilise Discord : cas d'usage identique, moins de tests réels |
| **Spotify** | Depuis 2026, le mode développement exige un compte Premium pour le développeur et limite l'accès à 5 utilisateurs |
| **TikTok, X (Twitter)** | API réservée aux entreprises (TikTok) ou payante (X) |
| **Notion, Trello** | L'équipe suit ses tâches dans GitHub Projects : doublon avec GitHub |
| Gmail et Google Calendar comptés séparément | Même compte et même autorisation : les compter comme deux services gonflerait artificiellement le compte |
| **Horloge** (déclencheur à heure fixe, côté serveur) | Écartée de la sélection initiale ; elle reste simple à ajouter plus tard, sans API externe |
| **Réveil du téléphone** | Le serveur exécute les workflows : faire sonner une alarme demande des notifications push, une exécution en arrière-plan et un réveil intégré à l'application (Android interdit d'ouvrir l'Horloge système depuis l'arrière-plan). Charge importante sur le client mobile, hors de son rôle défini par le sujet (consulter et surveiller). Extension possible après le MVP |

## 5. Risques

| Risque | Atténuation |
|---|---|
| **Instagram** : l'API refuse les comptes personnels, et l'application Meta en mode développement n'accepte que les comptes déclarés comme testeurs | Les comptes de démonstration sont convertis en compte Créateur et ajoutés comme testeurs |
| **Instagram** : la publication exige une image accessible par une adresse publique, au format JPEG ; la NASA publie parfois une vidéo au lieu d'une photo | Le workflow vérifie le type de média avant de publier (condition) |
| **Gmail** : Google limite l'accès aux mails pour une application non vérifiée | Mode « test » de l'écran de consentement : jusqu'à 100 comptes testeurs déclarés, suffisant pour l'équipe et la démonstration |
| **Discord** : détecter un nouveau message demande un bot, en plus de l'autorisation OAuth2 | Prioriser la REAction (envoi) ; l'Action (détection) est un bonus si le temps le permet |
| Les fournisseurs n'acceptent comme adresse de retour OAuth2 que `https://` ou `http://localhost` | Serveur joignable en `https://` pour la démonstration mobile (voir [PropositionArchi_Hilal.md](archi/PropositionArchi_Hilal.md#9-risques-et-questions-ouvertes)) |
| Un service tiers est en panne le jour de la démonstration | Enregistrer une vidéo de secours, comme le demande le sujet |
| Lecture du sujet : « Each Service offers at least two components: an Action […], a REAction » | Lecture retenue : chaque service propose **au moins deux composants**. Météo et NASA n'ont que des Actions. À confirmer avec le local manager |
