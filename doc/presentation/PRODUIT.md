# Présentation : le produit et son contexte

Contenu de la première partie de la présentation finale. Son objectif : **le public comprend le produit et son contexte** avant la démonstration et la défense technique.

Ce document dit **quoi raconter et quoi montrer**. Les preuves détaillées sont dans les documents liés ; la lecture RNCP de cette partie est dans [E2.md](../RNCP/E2.md).

## 1. Le message en une phrase

> **AREA relie les services que l'utilisateur utilise déjà, pour qu'un événement dans l'un déclenche automatiquement une tâche dans les autres, sans qu'il ait à surveiller chacun à la main.**

## 2. Le contexte : un système d'information déjà en place

Un utilisateur n'arrive pas sur AREA les mains vides : il a déjà des comptes, des outils et des habitudes. C'est son **système d'information (SI) personnel**. AREA ne le remplace pas, il **s'y branche**.

| Constat | Conséquence pour l'utilisateur |
|---|---|
| Chaque service est **cloisonné** : GitHub notifie dans GitHub, Gmail dans Gmail, l'agenda dans l'agenda | Il doit ouvrir et surveiller chaque service séparément |
| Les informations importantes se **noient** dans les notifications | Il rate une demande de review, un mail de l'école, une échéance |
| Faire passer une information d'un service à l'autre est **manuel** | Il recopie un lien, crée un événement, prévient l'équipe à la main |

**Le besoin réel** n'est donc pas un nouveau service, mais des **liens entre les services existants**.

## 3. Le produit

| Élément | Ce qu'il fait | Où le vérifier |
|---|---|---|
| **Briques** | 6 services, 21 composants : 14 Actions (des événements) et 7 REActions (des tâches) | [ACTIONS_REACTIONS.md](../product/ACTIONS_REACTIONS.md) |
| **Workflow** | L'utilisateur assemble un trigger, des réactions et au plus une condition à deux branches. Rien n'est codé en dur : n'importe quelle Action peut déclencher n'importe quelle REAction | [WORKFLOWS.md §1](../product/WORKFLOWS.md#1-principe--lutilisateur-construit-ses-workflows) |
| **Serveur** | Détecte les événements (hooks) et exécute les workflows, même quand aucun client n'est ouvert | [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) |
| **Client web** | Construire ses workflows dans le builder, connecter ses services | [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) |
| **Client mobile** | Consulter ses workflows et surveiller leurs exécutions | [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) |

Les services retenus :

| Service | Accès | Besoin réel |
|---|---|---|
| GitHub | OAuth2 | Suivre ses dépôts sans surveiller GitHub en permanence |
| Discord | OAuth2 | Recevoir les alertes là où l'on discute déjà |
| Google (Gmail et Agenda) | OAuth2 | Ne pas rater un mail important ni une échéance |
| Instagram | OAuth2 | Publier ou réagir sur son compte sans ouvrir l'application |
| Météo (Open-Meteo) | Aucun | Être prévenu d'une météo qui change sa journée |
| NASA (photo du jour) | Clé d'API du serveur | Recevoir et partager un contenu de qualité sans effort |

Source : [SERVICES_SELECTION.md](../product/SERVICES_SELECTION.md).

## 4. Premier cas : le SI de l'équipe

Le cas principal est le nôtre. Il part d'un besoin réel et se démontre avec de vraies données.

### 4.1 Le SI existant

| Outil | Usage dans l'équipe | Source |
|---|---|---|
| **GitHub** | Code, issues, GitHub Projects, PR relues obligatoirement avant intégration | [TOOLS.md](../management/TOOLS.md), [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#relecture) |
| **Discord** | Toute la communication de l'équipe | [TOOLS.md](../management/TOOLS.md#communication--discord) |
| **Google** | Mails de l'école, agenda | [SERVICES_SELECTION.md §3.3](../product/SERVICES_SELECTION.md#33-google--gmail-et-google-calendar-oauth2) |

### 4.2 Le problème vécu

Chaque PR doit être relue par un autre membre, sous 48 h. Une demande de review arrive dans les notifications GitHub, mélangée au reste. Une review vers `prod` est plus urgente qu'une autre, mais rien ne la distingue. Résultat constaté sur le dépôt : la plupart des relectures sont des approbations sans commentaire ([C14.md](../RNCP/C14.md)). Le besoin est de traiter chaque demande de review à temps, en commençant par les plus urgentes.

### 4.3 L'usage créé : « Review demandée »

```text
[trigger] GitHub : review demandée
    │
[node_1] condition : branche cible = "prod" ?
    ├── oui → Discord : alerte urgente
    │         → Google Agenda : créneau de 30 min pour relire
    │         → GitHub : commentaire sur la PR avec le lien du créneau
    │         → Gmail : récapitulatif avec les liens
    └── non → Discord : simple message
```

| Ce que montre ce cas | Pourquoi c'est un nouvel usage |
|---|---|
| Une demande de review devient **un créneau dans l'agenda** | Ni GitHub ni Google ne le font seuls |
| Le lien du créneau est **réécrit sur la PR** (`{{ node_3.event_url }}`) | L'auteur voit quand sa PR sera relue, sans demander |
| L'urgence est **décidée par une règle** (branche `prod`) | L'utilisateur ne trie plus ses notifications à la main |

Spécification complète : [WORKFLOWS.md §6.2](../product/WORKFLOWS.md#62-final---review-demandée-).

## 5. Généralisation : un utilisateur type

Le même principe vaut pour toute personne qui a déjà des comptes sur ces services.

| Besoin | Services déjà utilisés | Usage créé par AREA |
|---|---|---|
| Ne pas être surpris par la pluie sur le trajet | Météo, Discord | Pluie probable à plus de 60 % → message Discord |
| Ne pas rater un mail de l'école | Gmail, Discord, Agenda | Mail d'un expéditeur `@epitech.eu` → alerte Discord et rappel « Répondre au mail » dans l'agenda |
| Voir ses issues dans son agenda | GitHub, Agenda | Nouvelle issue → événement dans l'agenda |
| Être prévenu d'une échéance là où l'on est déjà | Agenda, Discord | Événement qui commence bientôt → message Discord |
| Répondre vite aux commentaires | Instagram, Discord | Nouveau commentaire → message Discord |
| Partager la photo de l'espace | NASA, Instagram, Discord | Nouvelle photo → si c'est une image, publication Instagram, sinon le lien sur Discord |

Source : [WORKFLOWS.md §5 et §7](../product/WORKFLOWS.md#7-exemples-de-combinaisons-utiles).

**À dire :** une même Action sert des besoins différents selon l'utilisateur. La photo NASA peut devenir un message Discord pour l'un, un mail pour un autre, une publication Instagram pour un troisième : seule la définition enregistrée change ([WORKFLOWS.md §5](../product/WORKFLOWS.md#5-une-même-action-des-workflows-différents)).

## 6. Ce qu'AREA ajoute au SI, sans le remplacer

| Principe | Ce que cela veut dire | Où le vérifier |
|---|---|---|
| **Pas de nouvel outil à adopter** | L'utilisateur garde ses services ; il reçoit les résultats là où il est déjà (Discord, Gmail, Agenda) | [SERVICES_SELECTION.md](../product/SERVICES_SELECTION.md) |
| **Accès délégué, pas de mot de passe** | Les 4 services avec compte se connectent en OAuth2 : l'utilisateur autorise AREA sans lui donner son mot de passe | [SERVICES_SELECTION.md §2](../product/SERVICES_SELECTION.md#2-sélection-retenue) |
| **Permissions minimales par composant** | Chaque Action ou REAction déclare la permission exacte dont elle a besoin (par exemple, lecture seule des issues pour `github_issue_opened`) | [serviceAuthorization.ts](../../project/backend/src/serviceAuthorization/serviceAuthorization.ts) |
| **Combinable** | Ajouter une brique la rend combinable avec toutes les autres : 14 Actions × 7 REActions donnent déjà 98 AREA simples | [WORKFLOWS.md §1](../product/WORKFLOWS.md#1-principe--lutilisateur-construit-ses-workflows) |

## 7. Déroulé proposé (environ 4 minutes)

| Temps | Contenu | Visuel |
|---|---|---|
| 0:00 | Le message en une phrase (section 1) | Une seule phrase à l'écran |
| 0:20 | Le constat : des services cloisonnés (section 2) | Les 6 logos, sans liens entre eux |
| 1:00 | Le produit : briques, workflow, serveur, deux clients (section 3) | Les mêmes logos, reliés par AREA |
| 1:40 | Le cas de l'équipe : le problème des reviews, puis le workflow (section 4) | Le schéma du workflow « Review demandée » |
| 2:50 | La généralisation : 3 exemples du tableau de la section 5 | Un tableau de trois lignes |
| 3:30 | Ce qu'AREA ajoute sans remplacer (section 6), puis transition vers la démonstration | Une liste de quatre points |

Le visuel **soutient** le discours : les preuves restent dans le dépôt et la démonstration ([#300](https://github.com/eric-faure-dunand/AREA/issues/300)).

## 8. Questions probables

| Question | Réponse courte | Appui |
|---|---|---|
| Pourquoi ces 6 services et pas Slack, Outlook ou Notion ? | Ce sont ceux que l'équipe utilise ; Slack ferait doublon avec Discord, Notion avec GitHub Projects, Outlook risque d'être bloqué par le compte de l'école | [SERVICES_SELECTION.md §4](../product/SERVICES_SELECTION.md#4-alternatives-écartées) |
| Qu'apporte AREA par rapport aux notifications natives ? | Les notifications restent dans leur service ; AREA fait **agir** un autre service (créer un créneau, commenter, publier) et applique une règle (condition) | Section 4.3 |
| L'utilisateur doit-il faire confiance à AREA avec ses comptes ? | Il accorde un accès OAuth2 limité à ce dont chaque composant a besoin, révocable depuis le service | Section 6 |
| Les workflows sont-ils imposés ? | Non : la plateforme fournit des briques, l'utilisateur assemble | [WORKFLOWS.md §1](../product/WORKFLOWS.md#1-principe--lutilisateur-construit-ses-workflows) |

## 9. Limites à assumer

- **État au 27/12/2026** : les briques et les workflows sont spécifiés, mais les connecteurs, le moteur ([#128](https://github.com/eric-faure-dunand/AREA/issues/128)) et les hooks ne sont pas encore livrés sur `dev`. La présentation finale doit décrire ce qui est **démontré**, pas ce qui est prévu.
- Les **Actions Discord** (détecter un message) demandent un bot en plus de l'OAuth2 ; elles ne sont comptées que si elles sont livrées ([SERVICES_SELECTION.md §5](../product/SERVICES_SELECTION.md#5-risques)).
- **Instagram** exige un compte professionnel déclaré comme testeur ; **Gmail**, un écran de consentement en mode test.
- Le cas « Review demandée » dépend de GitHub, Google et Discord le jour J : prévoir une PR de test vers `prod` et une **vidéo de secours**.
