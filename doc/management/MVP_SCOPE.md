# Périmètre attendu au MVP : réponses du local manager

## 1. Objectif

Savoir quelles sub-issues marquées « si présent au MVP » sont à faire.

Le sujet ne tranchait pas cinq points sur le contenu du MVP. Ils ont été posés au local manager **à l'oral, lors du suivi du vendredi 4 décembre 2026**. Ce document note ses réponses et en déduit, pour chaque issue concernée, si elle est **à faire au MVP** ou **reportée au Final**.

## 2. Synthèse des décisions

| Question | Réponse | Conséquence principale |
|---|---|---|
| Q1. Clients présents au MVP | **Web et mobile**, le mobile sur **tout le parcours du MVP** | #112, #113, #157, #158 à faire ; tâches M6 à M12 du mobile au MVP |
| Q2. Création du workflow du MVP | **Par l'API, accepté** : le builder web n'est pas obligatoire pour créer ce workflow | Le builder peut être partiel au MVP |
| Q3. Première documentation technique | **Composants et conteneurs**, **relecture doc / code**, **avec schémas** | #130, #131, #136 au MVP ; #132 à #135 au Final |
| Q4. Lieu de déploiement | **Serveur en ligne** | Hébergement, nom de domaine et HTTPS à mettre en place avant le MVP |
| Q5. Authentification au MVP | **Locale et OIDC** | Création et confirmation de compte, connexion locale et Google au MVP |

## 3. Détail des questions et des réponses

### Q1. Clients présents au MVP

> Le client web et le client mobile doivent-ils être présents au MVP ? Si oui, avec quel périmètre minimal ?

**Réponse :** les deux clients sont attendus au MVP. Le client mobile doit couvrir **tout le parcours du MVP** : inscription et connexion, liste des workflows, activation et désactivation, historique d'exécution.

**Conséquences :**

- Le client web est ajouté à la stack ([#112](https://github.com/eric-faure-dunand/AREA/issues/112)) et vérifié par son linter ([#157](https://github.com/eric-faure-dunand/AREA/issues/157)).
- La stack produit l'APK ([#113](https://github.com/eric-faure-dunand/AREA/issues/113)) et le client mobile est vérifié par son linter ([#158](https://github.com/eric-faure-dunand/AREA/issues/158)).
- Les tâches M6 à M12 de [MOBILE_CLIENT_TASKS.md](../Frontend/tasks/MOBILE_CLIENT_TASKS.md) restent au MVP, comme prévu dans le plan mobile.
- Le build de l'APK prend environ 9 minutes et 10 Go dans Docker ([FRONTEND_SELECTION.md §7](../selection/technologies/FRONTEND_SELECTION.md#7-client-mobile)) : à prévoir dans la stack et la CI.

### Q2. Création du workflow du MVP

> Le workflow du MVP doit-il être créé avec le builder web, ou peut-il être créé autrement ?

**Réponse :** la création **par l'API** est acceptée (par exemple depuis l'interface OpenAPI). Le builder web n'est pas exigé pour créer le workflow du MVP.

**Conséquences :**

- Le workflow NASA du MVP ([WORKFLOWS.md](../product/WORKFLOWS.md)) est enregistré par l'API, en passant par la validation à l'enregistrement. Il n'est jamais inséré directement en base.
- Les tâches du builder ([WEB_CLIENT.md](../Frontend/tasks/WEB_CLIENT.md), WB1 à WB10) ne bloquent plus la démonstration du MVP. Le builder reste développé pendant le Sprint 3 ; ce qui n'est pas terminé passe au Final.
- Le client web doit quand même être présent (Q1) : au minimum les écrans de compte (U12), des services (C11) et la liste des workflows (WC8).

### Q3. Contenu de la première documentation technique

> Que doit contenir la première documentation technique de l'architecture cœur ? Un format est-il attendu ?

**Réponse :** au MVP, le local manager attend :

- les **composants, leurs interactions et le style d'architecture** ;
- la **décomposition en conteneurs**, justifiée ;
- une **relecture de la documentation par rapport au code** livré ;
- des **schémas d'architecture** (composants, conteneurs, flux) en plus du texte.

Les autres thèmes peuvent attendre le Final.

| Thème | Sub-issue de [#101](https://github.com/eric-faure-dunand/AREA/issues/101) | Décision |
|---|---|---|
| Composants, interactions, style d'architecture | [#130](https://github.com/eric-faure-dunand/AREA/issues/130) | **À faire au MVP**, avec schéma |
| Décomposition en conteneurs, justifiée | [#131](https://github.com/eric-faure-dunand/AREA/issues/131) | **À faire au MVP**, avec schéma |
| Modèle de workflow et sémantique d'échec | [#132](https://github.com/eric-faure-dunand/AREA/issues/132) | Reportée au Final |
| Persistance : modèle et justification | [#133](https://github.com/eric-faure-dunand/AREA/issues/133) | Reportée au Final |
| Décision sur les événements des hooks | [#134](https://github.com/eric-faure-dunand/AREA/issues/134) | Reportée au Final |
| Identités externes et cycle de vie des credentials | [#135](https://github.com/eric-faure-dunand/AREA/issues/135) | Reportée au Final |
| Relecture de la documentation par rapport au code | [#136](https://github.com/eric-faure-dunand/AREA/issues/136) | **À faire au MVP** |

La documentation est rédigée dans `doc/architecture/ARCHITECTURE.md` (tâche TD-2 de [TECH_DOC.md](tasks/TECH_DOC.md)). La décomposition en conteneurs doit décrire la stack réellement déployée sur le serveur en ligne (Q4).

### Q4. Lieu de déploiement du MVP

> Où le MVP doit-il être déployé ?

**Réponse :** sur un **serveur en ligne**.

**Conséquences :**

- La cible documentée le 19/12/2026 est un VPS Linux avec Docker Compose, un proxy HTTPS et des certificats Let’s Encrypt. L’hébergeur, le domaine, le proxy et les paramètres ACME restent à définir. Voir [l’architecture cible](../architecture/ARCHITECTURE.md#7-déploiement-cible-du-mvp) et la section 5.
- HTTPS est nécessaire : les fournisseurs OAuth2 et OIDC (Google, Discord) n'acceptent comme adresse de retour que `https://` ou `http://localhost`. Les adresses de retour sont donc déclarées avec le nom de domaine du serveur.
- Le téléphone joint le serveur par son **adresse publique en HTTPS**, saisie dans l'écran de configuration de l'adresse du serveur (M3). Il n'a pas besoin d'être sur le même réseau que le serveur.
- Les secrets (clé NASA, clients OAuth, clé de chiffrement des jetons) sont fournis au serveur par des variables d'environnement, jamais commités.
- La base ne doit pas être exposée sur Internet : seuls le serveur d'application et le client web sont publiés, derrière un proxy HTTPS.
- La stack reste lançable en local depuis un clone neuf ([#116](https://github.com/eric-faure-dunand/AREA/issues/116)) : c'est la preuve de reproductibilité exigée par [#99](https://github.com/eric-faure-dunand/AREA/issues/99). Le README ([#115](https://github.com/eric-faure-dunand/AREA/issues/115)) documente les deux usages : en local et sur le serveur.

### Q5. Authentification au MVP

> Quelle authentification doit être prête au MVP ?

**Réponse :** **locale et OIDC**.

**Conséquences :**

- Création et confirmation de compte, connexion locale et connexion avec Google (OIDC) sont au MVP : tâches U1 à U12 de [ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md), et M6 à M8 côté mobile.
- Le workflow du MVP appartient à un utilisateur authentifié ([#121](https://github.com/eric-faure-dunand/AREA/issues/121)).
- L’email de confirmation doit pouvoir partir depuis le serveur en ligne. L’[ADR-003](../architecture/decisions/ADR-003-smtp-transactionnel.md) retient Brevo comme relais cible et conserve Mailpit pour le développement. L’envoi depuis le serveur en ligne reste à valider.

## 4. Décision par issue

| Issue | Titre | Décision |
|---|---|---|
| [#112](https://github.com/eric-faure-dunand/AREA/issues/112) | Ajouter le client web à la stack | **À faire au MVP** (Q1) |
| [#113](https://github.com/eric-faure-dunand/AREA/issues/113) | Produire l'application Android via la stack | **À faire au MVP** (Q1) |
| [#157](https://github.com/eric-faure-dunand/AREA/issues/157) | Configurer le linter du client web | **À faire au MVP** (Q1) |
| [#158](https://github.com/eric-faure-dunand/AREA/issues/158) | Configurer le linter du client mobile | **À faire au MVP** (Q1) |
| [#130](https://github.com/eric-faure-dunand/AREA/issues/130), [#131](https://github.com/eric-faure-dunand/AREA/issues/131), [#136](https://github.com/eric-faure-dunand/AREA/issues/136) | Composants, conteneurs, relecture doc / code | **À faire au MVP**, avec schémas (Q3) |
| [#132](https://github.com/eric-faure-dunand/AREA/issues/132) à [#135](https://github.com/eric-faure-dunand/AREA/issues/135) | Workflow, persistance, hooks, credentials | **Reportées au Final** (Q3) |
| [#99](https://github.com/eric-faure-dunand/AREA/issues/99), #114, #115, #116 | Produit déployable, Compose, README, clone neuf | **À faire au MVP**, avec déploiement sur un serveur en ligne (Q4) |
| [#100](https://github.com/eric-faure-dunand/AREA/issues/100) | Workflow de bout en bout | **À faire au MVP** ; workflow créé par l'API (Q2) |
| [#121](https://github.com/eric-faure-dunand/AREA/issues/121) | Authentifier l'utilisateur propriétaire du workflow | **À faire au MVP**, en local et OIDC (Q5) |

## 5. Points ouverts

Ces points découlent des réponses mais n'ont pas encore de décision ni de responsable.

| Point | Pourquoi | Responsable |
|---|---|---|
| Choisir l'hébergeur du serveur en ligne | Q4 : aucun hébergeur n'est choisi | _à désigner_ |
| Nom de domaine et certificat HTTPS | Domaine à choisir, certificats Let’s Encrypt à émettre et renouvellement à vérifier. Adresses de retour OAuth2 et OIDC, accès depuis le téléphone | _à désigner_ |
| Déploiement de la stack sur le serveur et gestion des secrets | Variables d'environnement, base non exposée | _à désigner_ |
| Mise en service des emails de confirmation | Q5 : Brevo retenu, identifiants et authentification du domaine à configurer, envoi réel à valider | _à désigner_ |
| Charge du Sprint 3 | Mobile sur tout le parcours, serveur en ligne et OIDC s'ajoutent au MVP | À revoir au sprint planning |

Une issue est à créer pour chacun de ces points, rattachée à [#99](https://github.com/eric-faure-dunand/AREA/issues/99).

## 6. Suites à donner

| Étape | Responsable proposé | État |
|---|---|---|
| Commenter chaque issue de la section 4 avec la décision et un lien vers ce document | Eric (Product Owner) | À faire |
| Créer les issues des points ouverts (section 5) | Eric | À faire |
| Répercuter les décisions dans les plans : [MVP_DELIVERABLES_TASK.md](tasks/MVP_DELIVERABLES_TASK.md), [BUILD_AND_LAUNCH_TASKS.md](tasks/BUILD_AND_LAUNCH_TASKS.md), [TECH_DOC.md](tasks/TECH_DOC.md), plans web et mobile | Responsable de chaque plan | À faire |
| Fermer #109 | Eric | Quand les étapes ci-dessus sont faites |

## 7. Journal des réponses

| Date | Question | Réponse | Canal | Noté par |
|---|---|---|---|---|
| 04/12/2026 | Q1. Clients présents au MVP | Web et mobile ; le mobile couvre tout le parcours du MVP | Oral, suivi | Soha |
| 04/12/2026 | Q2. Création du workflow du MVP | La création par l'API est acceptée | Oral, suivi | Soha |
| 04/12/2026 | Q3. Première documentation technique | Composants et conteneurs, relecture doc / code, avec schémas | Oral, suivi | Soha |
| 04/12/2026 | Q4. Lieu de déploiement | Serveur en ligne | Oral, suivi | Soha |
| 04/12/2026 | Q5. Authentification au MVP | Locale et OIDC | Oral, suivi | Soha |
