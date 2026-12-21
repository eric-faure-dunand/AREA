# Plan des tâches : abonnement aux services et credentials délégués

## 1. Périmètre

Ce que le sujet demande :

- l'utilisateur **choisit les services** sur lesquels il a un compte et **s'y abonne** ;
- quand le produit doit agir plus tard au nom de l'utilisateur, il utilise **le mécanisme d'autorisation du service** (souvent OAuth2) ;
- le serveur **stocke les credentials délégués** nécessaires aux hooks, qui tournent sans client ouvert ;
- leur **cycle de vie est documenté**.

Hors de ce document :

| Sujet | Où c'est traité |
|---|---|
| Connexion de l'utilisateur à AREA (local et OIDC) | Issue « comptes et authentification » |
| Chiffrement des jetons au repos (clé, rotation, preuve) | Feature SEC-CRYPTO ([FEATURE_SELECTION.md](../FEATURE_SELECTION.md)) |
| Écrans mobiles des services | M13 et M14 de [MOBILE_CLIENT_TASKS.md](MOBILE_CLIENT_TASKS.md) |
| Flux de connexion depuis le mobile | [PropositionArchi_Hilal.md](../archi/PropositionArchi_Hilal.md#4-connexion-dun-service-oauth2-depuis-le-mobile) |

Les tâches ne dépendent pas de la technologie serveur retenue.

## 2. Type d'accès par service

D'après [SERVICES_SELECTION.md](../../product/SERVICES_SELECTION.md) :

| Service | Accès | Ce que le serveur conserve |
|---|---|---|
| GitHub | OAuth2 | Jeton d'accès |
| Discord | OAuth2 (`webhook.incoming`) | Adresse du webhook du salon choisi par l'utilisateur |
| Google (Gmail + Calendar) | OAuth2, accès hors ligne | Jeton d'accès (court) et jeton de rafraîchissement |
| Instagram | OAuth2 (Instagram Login) | Jeton longue durée, à prolonger avant expiration |
| NASA | Clé d'API de l'application | Rien par utilisateur : la clé est un secret du serveur |
| Météo (Open-Meteo) | Aucun | Rien |

### Portées et permissions par composant (C2)

Les [métadonnées du backend](../../../project/backend/src/serviceAuthorization/serviceAuthorization.ts)
associent les permissions aux identifiants de [#4](../../product/ACTIONS_REACTIONS.md).
Les portées d’un composant décrivent son besoin minimal. Le futur flux C5
déterminera les portées à demander selon les composants pris en charge.
Le catalogue de découverte continue d’indiquer si une connexion utilisateur
est nécessaire via `connection`. NASA utilise une clé du serveur et
Open-Meteo fonctionne sans clé. Le workflow du MVP ne demande ainsi que
l’autorisation d’envoi Discord. [Scénario MVP](../../product/WORKFLOWS.md#61-mvp--photo-de-lespace-du-jour)

Sources officielles consultées le 21 décembre 2026.

**GitHub**

- Une **GitHub App avec autorisation utilisateur OAuth2** limite l’accès
  effectif aux dépôts et permissions en commun entre l’installation et
  l’utilisateur. C3 configure l’application et sélectionne les dépôts
  nécessaires lors de l’installation. Une OAuth App classique permettrait
  la lecture publique sans portée et l’écriture publique via `public_repo`,
  avec des droits plus larges sur les dépôts publics de l’utilisateur.
  Pour les dépôts privés, `repo` donne également accès au code et à
  d’autres ressources dont AREA n’a pas besoin.
  [Autorisation déléguée GitHub App](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-with-a-github-app-on-behalf-of-a-user)
  · [Portées OAuth App](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps)
- Au niveau de chaque composant, **Issues: read** suffit à détecter une
  nouvelle issue ou une assignation à l’utilisateur dans un dépôt choisi.
  **Pull requests: read** suffit à vérifier les reviewers demandés et
  l’état de fusion. **Issues: write** permet de créer une issue et de
  publier un commentaire général sur une issue ou une PR via l’endpoint
  des commentaires d’issue. Cet endpoint accepte aussi **Pull requests:
  write**, inutile ici puisque **Issues: write** est déjà nécessaire.
  Le jeu complet demande donc **Issues: write** et **Pull requests: read**.
  Le commentaire du scénario Final est un commentaire général de PR.
  [Issues](https://docs.github.com/en/rest/issues/issues)
  · [Demandes de review](https://docs.github.com/en/rest/pulls/review-requests)
  · [PR](https://docs.github.com/en/rest/pulls/pulls)
  · [Commentaires](https://docs.github.com/en/rest/issues/comments#create-an-issue-comment)
- Ces droits sont configurés sur la GitHub App par C3. C5 échange le code
  contre un jeton utilisateur et doit tenir compte de l’installation ainsi
  que des dépôts accessibles. Les permissions de dépôt ne sont pas
  envoyées dans `scope` et le champ de portées retourné peut être vide.
  [Permissions GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app)
  · [Jeton utilisateur](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app)
- Avec les jetons expirants activés par défaut, le jeton utilisateur
  expire après huit heures et le jeton de rafraîchissement après six mois.
  C15 devra prendre en compte la rotation des deux jetons et éviter deux
  rafraîchissements simultanés d’une même connexion, puisque chaque échange
  invalide les anciens jetons. Un jeton de rafraîchissement expiré impose
  une nouvelle autorisation. La valeur `offline_access` documentée pour
  forcer l’expiration ne confère aucune permission sur les dépôts.
  [Rafraîchissement GitHub App](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens)

**Discord**

- L’envoi utilise `webhook.incoming`. Le consentement choisit le salon et
  produit le webhook utilisé par la REAction. La connexion du MVP se limite
  à cette portée. [Discord OAuth2](https://docs.discord.com/developers/topics/oauth2#webhooks)
- Les deux Actions de lecture nécessitent l’installation du bot sur le
  serveur Discord par une personne autorisée. Le bot doit aussi avoir
  `VIEW_CHANNEL` sur le salon choisi. L’intent `GUILD_MESSAGES` donne accès
  aux événements de message et l’intent privilégié `MESSAGE_CONTENT` donne
  accès au contenu publié par les deux Actions. Ce dernier doit être activé
  et peut nécessiter l’accord de Discord pour une application vérifiée.
  [Installation du bot](https://docs.discord.com/developers/topics/oauth2#bot-authorization)
  · [Gateway](https://docs.discord.com/developers/events/gateway)
  · [Permissions](https://docs.discord.com/developers/topics/permissions)
- Pour `discord_message_mentions_me`, l’utilisateur consent aussi à
  `identify`. Cette portée permet de lire son identifiant Discord via
  `/users/@me` et de l’associer à son compte AREA pour filtrer les mentions.
  Elle n’accorde aucun droit sur le salon. L’accès du bot au salon ne
  prouve pas que l’utilisateur y est autorisé. Le futur connecteur devra
  vérifier séparément que l’utilisateur peut accéder au salon avant
  d’y activer la surveillance.
  [Portées OAuth2 Discord](https://docs.discord.com/developers/topics/oauth2#oauth2-scopes)
  · [Permissions de salon](https://docs.discord.com/developers/topics/permissions)

**Google**

- La réception Gmail utilise `gmail.readonly` pour obtenir l’extrait et
  filtrer par expéditeur ou objet via `q`. La portée `gmail.metadata` ne
  permet pas cette recherche ni l’accès au contenu nécessaire à l’extrait.
  L’envoi utilise `gmail.send`, qui n’accorde aucune lecture de la boîte.
  [List](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list)
  · [Get](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/get)
  · [Send](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send)
  · [Portées Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes)
- Calendar lit les événements de l’agenda choisi avec
  `calendar.events.readonly`, y compris un agenda partagé accessible.
  Pour créer un événement dans un agenda appartenant à l’utilisateur, dont
  son agenda principal pour la démonstration, `calendar.events.owned` suffit.
  Cette portée permet aussi de modifier ou de supprimer des événements de
  ces agendas. Écrire dans un agenda partagé nécessiterait `calendar.events`,
  plus large. Un sélecteur qui liste les agendas par l’API demanderait
  séparément `calendar.calendarlist.readonly`. `calendar.app.created`
  limiterait l’écriture aux agendas créés par AREA et changerait le scénario.
  [Portées Calendar](https://developers.google.com/workspace/calendar/api/auth)
  · [Events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list)
  · [Events.insert](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert)
  · [CalendarList.list](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list)
- Gmail et Calendar partagent la connexion Google. L’accès hors ligne
  utilise le paramètre `access_type=offline`. En mode externe de test,
  Google limite l’audience à 100 testeurs déclarés et le jeton de
  rafraîchissement expire après sept jours avec ces portées. En production,
  `gmail.readonly` est une portée restreinte et le traitement de ses données
  côté serveur peut nécessiter une évaluation de sécurité. `gmail.send` est
  une portée sensible. [OAuth Google](https://developers.google.com/identity/protocols/oauth2/web-server)
  · [Expiration](https://developers.google.com/identity/protocols/oauth2)
  · [Audience](https://support.google.com/cloud/answer/15549945)
  · [Portées et vérification Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes)

**Instagram**

- La lecture des publications du compte utilise `instagram_business_basic`.
  La publication ajoute `instagram_business_content_publish`. Pour le
  workflow NASA, Meta doit pouvoir récupérer le JPEG à une URL publique.
  [Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login)
  · [Publication](https://developers.facebook.com/documentation/instagram-platform/content-publishing)
- Lire les commentaires et y répondre publiquement ajoute
  `instagram_business_manage_comments` à la portée de base. Meta regroupe
  lecture et modération dans la même permission. Les messages privés ne
  font pas partie des composants retenus.
  [Modération](https://developers.facebook.com/documentation/instagram-platform/comment-moderation)
- Instagram Login cible les comptes professionnels Créateur ou Business,
  sans Page Facebook liée. Standard Access couvre les comptes gérés et
  ajoutés à l’application. Advanced Access est nécessaire pour les comptes
  professionnels tiers. L’alternative Facebook Login apporte des
  prérequis et des permissions côté Page. [Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login)
  · [Niveaux d’accès](https://developers.facebook.com/documentation/instagram-platform/comment-moderation)

## 3. Cycle de vie des credentials délégués

Ce cycle est la base de la documentation demandée par le sujet (tâche C19).

| Étape | Déclencheur | Comportement attendu |
|---|---|---|
| **Obtention** | L'utilisateur clique sur « Connecter » (web ou mobile) | Flux OAuth2 piloté par le serveur ; le paramètre `state` est vérifié au retour |
| **Stockage** | Retour réussi du fournisseur | Jetons **chiffrés** en base, avec les portées accordées et la date d'expiration ; jamais renvoyés aux clients |
| **Utilisation** | Un hook vérifie une Action, ou une REAction s'exécute | Le serveur déchiffre le jeton au moment de l'appel uniquement |
| **Rafraîchissement** | Jeton expiré ou proche de l'expiration | Rafraîchissement automatique avant l'appel |
| **Échec du rafraîchissement** | Jeton de rafraîchissement refusé ou expiré | Connexion marquée « à reconnecter », workflows qui en dépendent mis en pause, statut visible sur les deux clients |
| **Révocation chez le fournisseur** | L'utilisateur retire l'accès depuis GitHub, Google… | Détectée au prochain appel refusé : même comportement que l'échec du rafraîchissement |
| **Déconnexion du service** | L'utilisateur clique sur « Déconnecter » | Révocation chez le fournisseur quand son API le permet, puis suppression des jetons |
| **Suppression du compte AREA** | L'utilisateur supprime son compte | Toutes ses connexions sont révoquées et supprimées |

## 4. Tâches

Estimations en story points (Fibonacci).

### A. Cadrage (Sprints 0 et 1)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| C1 | Valider en sprint planning le type d'accès par service (section 2) et le cycle de vie (section 3) | 1 | Hilal | 0 | #3 | Sections 2 et 3 validées par l'équipe |
| C2 | Déclarer dans le catalogue de chaque service son type d'accès et les portées OAuth2 demandées (les plus réduites possibles) | 2 | Ana | 1 | C1, #4 | L'endpoint de découverte indique pour chaque service s'il demande une connexion |
| C3 | Créer les applications développeur chez chaque fournisseur (GitHub, Discord, Google en mode test, Meta pour Instagram, clé NASA) ; secrets hors du dépôt ; procédure documentée | 3 | Eric | 1 | C1 | Chaque fournisseur renvoie vers le serveur ; aucun secret dans le dépôt ; un autre membre recrée la configuration en suivant la documentation |

### B. Socle serveur (Sprints 1 et 2)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| C4 | Table des connexions : utilisateur, service, jetons, portées, expiration, statut ; une seule connexion par couple (utilisateur, service) | 2 | Ana | 1 | Choix de la persistance | Migration commitée ; une deuxième connexion au même service remplace la première |
| C5 | Flux OAuth2 générique côté serveur : démarrage (`state`, PKCE si le fournisseur le permet), retour, échange du code, stockage | 5 | Eric | 2 | C2, C3, C4 | Un nouveau service OAuth2 s'ajoute par configuration, sans modifier le flux ; un `state` invalide est refusé |
| C6 | Ticket à usage unique pour démarrer la connexion depuis un client déjà authentifié | 2 | Eric | 2 | C5 | Un ticket réutilisé ou expiré est refusé |
| C7 | Endpoints : liste des services avec le statut de connexion de l'utilisateur, démarrer une connexion, déconnecter ; décrits dans l'OpenAPI avec leurs erreurs | 3 | Ana | 2 | C4, C5 | Les endpoints apparaissent dans l'OpenAPI et un test vérifie qu'ils la respectent |
| C8 | Brancher le stockage des jetons sur le chiffrement de SEC-CRYPTO | 2 | Florent | 2 | C4 | Les jetons sont illisibles en base ; un jeton altéré est refusé |

### C. MVP (Sprint 3)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| C9 | Connexion Discord : autorisation `webhook.incoming`, l'utilisateur choisit le salon, le webhook est stocké | 2 | Ana | 3 | C5 | Le workflow du MVP ([WORKFLOWS.md](../WORKFLOWS.md)) envoie son message dans le salon choisi |
| C10 | Services sans autorisation utilisateur : NASA (clé du serveur) et Météo disponibles sans étape de connexion | 1 | Ana | 3 | C7 | Les deux services s'utilisent dans un workflow sans connexion préalable |
| C11 | Écran web des services : liste, statut, connecter, déconnecter, « à reconnecter » | 3 | Soha | 3 | C7 | Un utilisateur connecte et déconnecte Discord depuis le web |

### D. Final

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| C12 | Connexion GitHub | 2 | Eric | Final | C5 | Le workflow « Review demandée » lit les reviews de l'utilisateur |
| C13 | Connexion Google (Gmail et Calendar) avec accès hors ligne ; écran de consentement en mode test avec les comptes testeurs | 3 | Eric | Final | C5 | Un jeton de rafraîchissement est obtenu et utilisé après expiration du jeton d'accès |
| C14 | Connexion Instagram (compte Créateur) et prolongation du jeton longue durée avant expiration | 3 | Ana | Final | C5 | Une photo est publiée par un workflow ; le jeton est prolongé automatiquement |
| C15 | Rafraîchissement automatique des jetons ; en cas d'échec : statut « à reconnecter » et pause des workflows dépendants | 5 | Ana | Final | C5, C13 | Un jeton de rafraîchissement révoqué met la connexion en « à reconnecter » sans faire planter le hook |
| C16 | Révocation : déconnexion d'un service, suppression du compte, révocation détectée chez le fournisseur | 3 | Eric | Final | C7, C15 | Après déconnexion, aucun jeton ne reste en base pour ce service |
| C17 | Aucun jeton dans les logs ni dans les réponses de l'API, vérifié par un test | 2 | Florent | Final | C8 | Un run complet ne fait apparaître aucun jeton dans les logs (critère partagé avec SEC-CRYPTO) |
| C18 | Tests du flux OAuth2 avec un fournisseur simulé : succès, refus de l'utilisateur, `state` invalide, code expiré, rafraîchissement refusé | 3 | Soha | Final | C5, C15 | Chaque cas a un test qui tourne en CI |
| C19 | Documenter le cycle de vie des credentials délégués (section 3) dans la documentation technique | 2 | Hilal | Final | C15, C16 | Chaque étape de la section 3 renvoie au code ou au test qui la démontre |
| C20 | Préparer les comptes de démonstration : testeurs Google, comptes Instagram Créateur ajoutés comme testeurs, salon Discord, vidéo de secours | 2 | Hilal | Final | C13, C14 | La démonstration des connexions est répétée et la vidéo est disponible |

**Total : 51 points** (cadrage 6, socle 14, MVP 6, final 25).

### Répartition

| Membre | Points |
|---|---|
| Eric | 18 |
| Ana | 18 |
| Soha | 6 |
| Hilal | 5 |
| Florent | 4 |

Eric et Ana portent l'essentiel, car le sujet place la gestion des credentials sur le serveur. Les écrans mobiles correspondants sont comptés dans [MOBILE_CLIENT_TASKS.md](MOBILE_CLIENT_TASKS.md).

## 5. Risques

| Risque | Atténuation |
|---|---|
| Google et Meta limitent l'accès des applications non vérifiées | Mode test avec comptes testeurs déclarés (C3, C20) |
| Les fournisseurs n'acceptent comme adresse de retour que `https://` ou `http://localhost` | Serveur joignable en `https://` pour la démonstration (voir [PropositionArchi_Hilal.md](../archi/PropositionArchi_Hilal.md#9-risques-et-questions-ouvertes)) |
| Chaque fournisseur gère l'expiration différemment (Google : rafraîchissement, Instagram : prolongation, GitHub et Discord : pas d'expiration par défaut) | Le flux générique (C5) laisse chaque connecteur préciser son comportement d'expiration |
| Un fournisseur ne propose pas d'API de révocation | Suppression locale des jetons et message invitant l'utilisateur à retirer l'accès chez le fournisseur |
