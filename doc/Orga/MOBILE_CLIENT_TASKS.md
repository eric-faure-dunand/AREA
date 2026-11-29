# Plan des tâches : client mobile

Issue #39. Ce document liste les tâches nécessaires pour construire le client mobile, du Sprint 1 au rendu final.

## 1. Périmètre

Ce que le sujet demande au client mobile :

- une application **Android** ;
- l'utilisateur peut **configurer l'adresse réseau du serveur** ;
- le client **liste les workflows**, permet de les **activer et désactiver**, et **montre ce qu'ils ont fait** ;
- le client est **responsive, visuellement cohérent et intuitif**.

Hors de ce document :

| Sujet | Où c'est traité |
|---|---|
| Accessibilité (WCAG AA) et 2 langues | #41 |
| APK installable produit par Docker Compose | #42 |
| Rapport d'audit d'accessibilité | #48 |
| Construire des workflows sur mobile | Hors périmètre (sujet : builder web uniquement) |
| iOS | Bonus facultatif, non planifié |

Les tâches ne dépendent pas de la technologie mobile retenue : celle-ci est fixée par le document de sélection front-end (#9).

## 2. Calendrier

| Sprint | Période | Objectif mobile |
|---|---|---|
| 0 | jusqu'au lundi 30/11, 14h | Plan |
| 1 | 30/11 → 04/12 | Socle : projet, CI, adresse du serveur, client API |
| 2 | 07/12 → 11/12 | Compte : inscription, connexion locale et OIDC |
| 3 | 14/12 → 18/12 | **MVP** : liste des workflows, activation, historique |
| Final | après le MVP | Services et OAuth2, robustesse, finitions, documentation |

## 3. Tâches

Estimations en story points (Fibonacci). « Serveur : … » désigne un endpoint qui doit exister côté serveur avant de commencer la tâche.

### A. Socle (Sprint 1)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| M1 | Initialiser le projet mobile : structure des dossiers, linter, framework de test, un test d'exemple | 2 | Hilal | 1 | #9 (choix de la techno) | `lint` et `test` passent en local sur un projet vide |
| M2 | Brancher le client mobile sur la CI : lint, tests et build à chaque PR | 2 | Hilal | 1 | M1, CI en place (#49) | Une PR avec un test en échec est marquée en rouge |
| M3 | Écran de configuration de l'adresse du serveur : saisie, validation du format, sauvegarde sur l'appareil, test de connexion | 3 | Hilal | 1 | M1 | L'adresse est conservée après redémarrage ; une adresse invalide ou injoignable affiche une erreur claire |
| M4 | Client API généré depuis la description OpenAPI, avec gestion commune des erreurs (serveur injoignable, délai dépassé, 401, 4xx, 5xx) | 3 | Hilal | 1 | M1, OpenAPI servie par le serveur | Un changement de l'OpenAPI qui casse le client est détecté à la compilation ou par un test |
| M5 | Navigation : séparation des écrans « non connecté » et « connecté » | 2 | Hilal | 1 | M1 | Un utilisateur non connecté ne peut pas ouvrir un écran protégé |

### B. Compte (Sprint 2)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| M6 | Inscription locale et écran « confirme ton compte » | 3 | Hilal | 2 | M4, M5, Serveur : inscription | Un compte créé depuis le mobile peut se connecter après confirmation ; les erreurs du serveur (email déjà pris…) sont affichées |
| M7 | Connexion locale, stockage **sécurisé** du jeton de session, déconnexion | 3 | Hilal | 2 | M4, M5, Serveur : connexion | Le jeton n'est pas stocké en clair ; la session survit au redémarrage ; la déconnexion efface le jeton |
| M8 | Connexion via OIDC : ouverture du navigateur système, retour dans l'application par lien profond (deep link) | 5 | Hilal | 2 | M7, Serveur : OIDC | Un utilisateur se connecte avec le fournisseur externe et revient connecté dans l'application |

### C. Workflows : MVP (Sprint 3)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| M9 | Liste des workflows de l'utilisateur : nom, état actif ou inactif, rafraîchissement, état vide, erreurs | 3 | Hilal | 3 | M7, Serveur : liste des workflows | Un workflow créé sur le web apparaît sur le mobile après rafraîchissement |
| M10 | Activer et désactiver un workflow depuis la liste | 2 | Hilal | 3 | M9, Serveur : activation | Le changement est visible sur le web ; en cas d'erreur, l'interrupteur revient à son état précédent |
| M11 | Historique d'un workflow : liste des exécutions (date, statut) et détail des étapes (succès, échec, message d'erreur) | 3 | Hilal | 3 | M9, Serveur : historique des exécutions | Une exécution déclenchée par un hook apparaît avec le statut de chaque nœud |
| M12 | Tests fonctionnels du parcours MVP : connexion → liste → activation → historique, avec succès et échecs | 3 | Hilal | 3 | M9, M10, M11 | Les tests tournent en CI et couvrent au moins un cas d'échec par écran |

### D. Final

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| M13 | Catalogue des services affiché depuis l'endpoint de découverte, sans liste codée en dur | 2 | Hilal | Final | M4, Serveur : découverte des services | Un service ajouté côté serveur apparaît sur le mobile sans modifier le code mobile |
| M14 | Abonnement à un service via OAuth2 : ouverture du navigateur, retour dans l'application, état « connecté » ou « à reconnecter » | 5 | Hilal | Final | M8, M13, Serveur : connexion aux services | L'utilisateur connecte un service OAuth2 depuis le mobile ; les services offerts sont les mêmes que sur le web |
| M15 | Robustesse : session expirée, service révoqué, serveur coupé pendant l'utilisation | 3 | Hilal | Final | M7, M14 | Chaque cas affiche un message compréhensible et propose une action (se reconnecter, réessayer) |
| M16 | Responsive : petits et grands écrans, orientation, taille de police système agrandie | 3 | Hilal | Final | M9 à M14 | Aucun texte coupé ni bouton inaccessible sur un petit téléphone et sur une tablette |
| M17 | Cohérence visuelle avec le web : couleurs, typographie, icônes, vocabulaire | 2 | Hilal | Final | Charte du client web | Les mêmes éléments portent le même nom et le même style sur les deux clients |
| M18 | Compléter les tests unitaires et fonctionnels des chemins de succès et d'échec importants | 3 | Hilal | Final | M13 à M16 | Chaque écran a au moins un test de succès et un test d'échec |
| M19 | Documentation du client mobile : lancement, configuration du serveur, structure du code, ajout d'un écran | 2 | Hilal | Final | M18 | Un autre membre lance le client en suivant uniquement la documentation |
| M20 | Démonstration mobile : scénario, données de test, vidéo de secours | 2 | Hilal | Final | M18 | La démonstration est répétée et la vidéo est disponible |

**Total : 56 points** (socle 12, compte 11, MVP 11, final 22).

## 4. Dépendances envers le serveur

Le client mobile ne fait que consommer l'API. Ces endpoints doivent exister et être décrits dans l'OpenAPI avant les tâches qui en dépendent :

| Endpoint (nom provisoire) | Nécessaire pour | Sprint |
|---|---|---|
| Description OpenAPI servie | M4 | 1 |
| Inscription, confirmation | M6 | 2 |
| Connexion locale | M7 | 2 |
| Connexion OIDC avec retour vers l'application | M8 | 2 |
| Liste des workflows, activation | M9, M10 | 3 |
| Historique des exécutions et de leurs étapes | M11 | 3 |
| Découverte des services | M13 | Final |
| Connexion d'un service (OAuth2) | M14 | Final |

## 5. Point à clarifier

Le sujet dit que construire des workflows sur mobile est hors périmètre. Mais l'exigence de langues demande que **les deux** clients soient utilisables en 2 langues « de l'inscription à la création d'une AREA », et une AREA est le plus petit workflow. Le texte ne tranche pas : à clarifier avec le local manager. Si la création d'une AREA sur mobile est exigée, une tâche est ajoutée en Final (formulaire simple Action → REAction, estimé à 5 points).

## 6. Risques

| Risque | Atténuation |
|---|---|
| Les endpoints du serveur arrivent en retard | Développer contre un serveur factice qui respecte l'OpenAPI ; prioriser les endpoints de la section 4 au sprint planning |
| OIDC et OAuth2 sur mobile (retour dans l'application par lien profond) plus difficiles que prévu | M8 est planifiée tôt (Sprint 2) pour réutiliser le mécanisme dans M14 |
| L'émulateur Android demande beaucoup de mémoire | Tester aussi sur un téléphone physique ; le build de l'APK se fait dans Docker (#42) |
| Une seule personne connaît le client mobile | Revue de chaque PR mobile par un autre membre ; documentation M19 |
