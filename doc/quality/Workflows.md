# Définition des workflows

## 1. Principe : l'utilisateur construit ses workflows

AREA **n'impose aucun workflow**. La plateforme fournit des **briques** que l'utilisateur assemble librement dans le builder web :

- des **Actions** : les événements détectés par les hooks (une nouvelle photo NASA, un nouveau mail, une review demandée…) ;
- des **REActions** : les tâches que le serveur sait exécuter (envoyer un message, envoyer un mail, publier une photo…) ;
- une **condition** optionnelle, qui envoie l'exécution dans l'une de deux branches.

**N'importe quelle Action peut déclencher n'importe quelle REAction.** Par exemple, quand la photo NASA du jour sort, un utilisateur peut choisir de recevoir un message Discord, un autre un mail, un troisième de la publier sur Instagram : c'est lui qui décide.

Rien n'est codé en dur : un workflow est une **définition enregistrée** (liste de nœuds et paramètres), que le moteur générique parcourt. Ajouter une Action ou une REAction à un service la rend immédiatement combinable avec toutes les autres.

> Les noms des Actions, REActions et clés publiées de ce document sont **provisoires** : ils seront alignés sur la définition de #4.

## 2. Ce que demande le sujet

- Chaque workflow fait **gagner du temps ou de l'effort** à l'utilisateur : enchaîner des services juste parce que c'est possible n'apporte rien.
- Une **AREA** (1 Action → 1 REAction) est le plus petit workflow possible.
- La chaîne normale est **linéaire**.
- Au plus **une condition**, à **deux branches**, jamais imbriquée.
- Les branches **terminent** le workflow et ne fusionnent pas.
- Un workflow sans condition ou avec une seule réaction reste valide.
- La validité de la structure est vérifiée **à l'enregistrement**.
- **MVP** : un workflow qui tourne de bout en bout avec 1 trigger, au moins 2 reactions et 1 condition.
- **Final** : un workflow utile avec **au moins 4 nœuds de réaction**, démontré et expliqué. Le modèle de données ne doit pas fixer 4 comme maximum.

## 3. Les briques disponibles

Chaque Action déclare les **clés** qu'elle publie : l'utilisateur peut les réutiliser dans les paramètres des nœuds suivants avec `{{ trigger.clé }}` ou `{{ node_N.clé }}`.

### 3.1 Actions (événements)

| Service | Action | Clés publiées |
|---|---|---|
| NASA | Nouvelle photo du jour | `title`, `media_type`, `url`, `explanation`, `date` |
| Météo | Pluie prévue dans les prochaines heures | `probability`, `start_time`, `city` |
| Météo | Température sous un seuil | `temperature`, `time`, `city` |
| GitHub | Nouvelle issue sur un dépôt | `issue_number`, `title`, `url`, `author` |
| GitHub | Review demandée | `pr_number`, `pr_title`, `pr_url`, `author`, `base_branch` |
| Google | Nouveau mail | `sender`, `subject`, `snippet`, `received_at` |
| Google | Événement du calendrier qui commence bientôt | `title`, `start_time`, `event_url` |
| Instagram | Nouveau commentaire sur un de mes posts | `author`, `text`, `post_url` |

### 3.2 REActions

| Service | REAction | Paramètres principaux | Clés publiées |
|---|---|---|---|
| Discord | Envoyer un message | texte, image (facultative) | `message_url` |
| Google | Envoyer un mail | destinataire, objet, corps | `message_id` |
| Google | Créer un événement dans le calendrier | titre, début, durée | `event_url` |
| GitHub | Créer une issue | dépôt, titre, description | `issue_url` |
| GitHub | Commenter une issue ou une PR | dépôt, numéro, texte | `comment_url` |
| Instagram | Publier une photo | image, légende | `post_url` |

Toute combinaison de ces tableaux est un workflow possible, dans la limite des règles de la section 4.

## 4. Règles d'assemblage

Le serveur vérifie ces règles **à l'enregistrement** : un workflow qui ne les respecte pas est refusé avec un message qui indique le nœud fautif. Les règles reprennent les propositions de [PropositionArchi_Soha.md](../architecture/proposals/PropositionArchi_Soha.md#41-modèle-de-workflow).

| Point | Règle retenue |
|---|---|
| Structure | Un seul trigger, en premier ; chaîne linéaire ; au plus une condition à deux branches, non imbriquée ; branches sans fusion |
| Nombre de réactions | Au moins une ; **aucun maximum** |
| Branche vide | **Valide** : le workflow s'arrête simplement de ce côté |
| Opérateurs de condition | Liste fermée (`equals`, `contains`, `greater_than`, `less_than`), sans code écrit par l'utilisateur |
| Données entre nœuds | Référence `{{ nœud.clé }}` vers un nœud **antérieur** et une clé **déclarée** par son type ; sinon l'enregistrement est refusé |
| Valeur absente à l'exécution | L'étape passe en échec avec le nom de la clé manquante, le run s'arrête, l'erreur apparaît dans l'historique |

## 5. Une même Action, des workflows différents

L'exemple de la photo NASA montre que la plateforme ne choisit pas à la place de l'utilisateur :

| Utilisateur | Ce qu'il a construit |
|---|---|
| A | NASA · nouvelle photo → Discord · envoyer un message |
| B | NASA · nouvelle photo → Google · envoyer un mail (objet : `{{ trigger.title }}`) |
| C | NASA · nouvelle photo → condition `{{ trigger.media_type }}` equals `"image"` → oui : Instagram · publier la photo → Discord · envoyer un message ; non : rien |

Les trois utilisent la même Action et le même moteur ; seule la définition enregistrée change.

## 6. Scénarios de démonstration

Les scénarios suivants **ne sont pas fournis par la plateforme** : l'équipe les construit dans le builder, comme le ferait un utilisateur, pour démontrer les exigences du MVP et du Final.

### 6.1 MVP : « Photo de l'espace du jour »

Cette section est la **spécification du workflow du MVP** ([#117](https://github.com/eric-faure-dunand/AREA/issues/117)). Les autres sub-issues de [#100](https://github.com/eric-faure-dunand/AREA/issues/100) s'appuient sur elle. Les identifiants et les clés viennent de [ACTIONS_REACTIONS.md](ACTIONS_REACTIONS.md).

**Gain pour l'utilisateur :** chaque jour, il reçoit la photo astronomique de la NASA dans son salon Discord, sans aller sur le site. Quand la NASA publie une vidéo à la place d'une photo, il reçoit le lien au lieu d'une image cassée.

**Pourquoi ce scénario pour le MVP :** il n'utilise que deux connecteurs parmi les plus simples (NASA, avec une clé d'API côté serveur, et Discord, dont l'envoi passe par un webhook autorisé en OAuth2). Le MVP démontre ainsi le moteur (trigger, condition, deux branches, données entre nœuds) sans dépendre des validations Google ou Instagram.

```text
[trigger] NASA : nouvelle photo du jour (nasa_apod_published)
    │
[node_1] condition : {{ trigger.media_type }} equals "image"
    ├── oui → [node_2] Discord : envoyer un message avec l'image (discord_send_message)
    └── non → [node_3] Discord : envoyer un message avec le lien (discord_send_message)
```

#### Action qui déclenche le workflow

| Élément | Spécification |
|---|---|
| Service | **NASA**, Astronomy Picture of the Day (APOD) |
| Action | `nasa_apod_published` : une nouvelle photo (ou vidéo) du jour est publiée |
| Accès | Clé d'API NASA côté serveur, en variable d'environnement ; aucune connexion de l'utilisateur à la NASA |
| Détection | Le hook interroge l'API APOD périodiquement ; l'intervalle est fixé par l'ADR des hooks (H1 de [HOOKS_TASKS.md](../Backend/tasks/HOOKS_TASKS.md)) |
| Identité d'une occurrence | La `date` de l'APOD : **un seul run par date**. Un APOD déjà traité n'en relance pas un second |
| Déclenchement à l'activation | Quand l'utilisateur active le workflow, un run est lancé tout de suite avec l'APOD du jour, s'il n'a pas déjà été traité pour ce workflow ; ensuite, un run à chaque nouvel APOD |
| Clés publiées | `title`, `media_type`, `url`, `explanation`, `date` |

#### Condition

| Élément | Spécification |
|---|---|
| Nœud | `node_1`, de type condition |
| Règle | `{{ trigger.media_type }}` `equals` `"image"` |
| Branche « oui » | `media_type` vaut exactement `image` → `node_2` |
| Branche « non » | Toute autre valeur (`video`, ou une autre valeur renvoyée par l'API) → `node_3` |

La branche « non » couvre volontairement tout ce qui n'est pas une image : seul ce qui est sûrement une image est envoyé comme image.

#### REActions

| Nœud | Branche | Service | REAction | Paramètres |
|---|---|---|---|---|
| `node_2` | oui | **Discord** | `discord_send_message` | Salon : celui choisi par l'utilisateur à la connexion de Discord ; texte : `🔭 {{ trigger.title }}` ; image : `{{ trigger.url }}` |
| `node_3` | non | **Discord** | `discord_send_message` | Salon : le même ; texte : `🎬 Aujourd'hui c'est une vidéo : {{ trigger.title }} {{ trigger.url }}` |

Le salon est celui que l'utilisateur choisit en autorisant le webhook Discord (OAuth2 `webhook.incoming`, tâche C9 de [SERVICE_SUBSCRIPTION_TASKS.md](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md)). Les deux REActions l'utilisent.

#### Conditions préalables

- L'utilisateur est **authentifié** : le workflow lui appartient ([#121](https://github.com/eric-faure-dunand/AREA/issues/121)).
- L'utilisateur a **connecté Discord** et choisi un salon ; la NASA ne demande aucune connexion.
- Le workflow est **enregistré** en passant par la validation à l'enregistrement (section 4), puis **activé**.

#### Échecs

Le workflow suit les règles générales de la section 4 :

| Cas | Comportement |
|---|---|
| Une clé utilisée est absente dans la réponse de la NASA (par exemple pas d'`url`) | L'étape concernée échoue avec le nom de la clé manquante ; le run s'arrête ; l'erreur est visible dans l'historique |
| L'API NASA ne répond pas ou renvoie une erreur | Aucun run n'est créé pour cette vérification ; le hook réessaie à la vérification suivante |
| Discord refuse ou ne répond pas (webhook supprimé, panne) | L'étape Discord échoue ; le run s'arrête ; l'erreur est visible dans l'historique. **Pas de reprise automatique au MVP** : les reprises relèvent de la feature ENG-RETRY |

#### Ce que le MVP démontre

| Exigence du sujet | Où elle est démontrée |
|---|---|
| 1 trigger | `nasa_apod_published` |
| Au moins 2 reactions | `node_2` et `node_3` (une par branche) |
| 1 condition | `node_1`, avec ses deux branches |
| Données entre nœuds | `{{ trigger.title }}` et `{{ trigger.url }}` dans les messages Discord |
| Exécution sans client ouvert | Le hook détecte le nouvel APOD et lance le run côté serveur |
| Pas de double traitement | Un même APOD (même `date`) ne crée qu'un run |

**Démonstration :** une image et une vidéo doivent toutes deux être montrées. Comme le type du jour ne se choisit pas, le test et la démonstration utilisent un **APOD simulé** (service NASA simulé, tâche CX-4 de [CONNECTOR.md](../Backend/tasks/CONNECTOR.md)) pour la branche qui n'est pas celle du jour.

#### Comportements à tester

Issue : [#150](https://github.com/eric-faure-dunand/AREA/issues/150). Le sujet attend au MVP que **des tests couvrent les comportements importants**, sans dire lesquels. Ceux du workflow du MVP sont listés ici, avec les cas à couvrir et l'issue qui en porte les tests. Le type de test (unitaire ou fonctionnel) est choisi par l'auteur du test, selon les [standards de code](../quality/CODING_STANDARDS.md) (TEST-1 à TEST-4) : chaque test couvre au moins un succès et un échec, et ne dépend d'aucun service tiers réel.

**Déjà couverts par une issue dédiée**

| # | Comportement | Cas à couvrir | Issue |
|---|---|---|---|
| B1 | **Validation structurelle à l'enregistrement** (section 4) | Acceptés : workflow avec condition et deux branches, sans condition, avec une seule réaction, avec une branche vide, avec un grand nombre de réactions (aucun maximum à 4). Refusés en `400 VALIDATION_ERROR`, car la forme imbriquée ne permet pas de les écrire ([WEB_API_NEEDS.md §6.3](../Frontend/WEB_API_NEEDS.md#63-erreurs-de-validation)) : aucun trigger, deux triggers, deux conditions, condition imbriquée, branches qui fusionnent. Refusés en `422 WORKFLOW_INVALID`, dont `details` nomme le nœud fautif et la règle : aucune réaction (`NO_REACTION`), deux nœuds avec le même identifiant (`DUPLICATE_NODE_ID`) | [#151](https://github.com/eric-faure-dunand/AREA/issues/151) |
| B2 | **Choix de branche par la condition** | `media_type` = `image` → branche « oui » (`node_2`) ; `video` → branche « non » (`node_3`) ; autre valeur → branche « non » ; seule la branche choisie s'exécute | [#152](https://github.com/eric-faure-dunand/AREA/issues/152) |
| B3 | **Le hook ne traite pas indéfiniment la même occurrence** | Un nouvel APOD crée un run ; le même APOD (même `date`) vu une seconde fois n'en crée pas ; deux détections simultanées du même APOD n'en créent qu'un ; après redémarrage du worker, un APOD déjà traité ne relance pas de run | [#153](https://github.com/eric-faure-dunand/AREA/issues/153) |

**À couvrir dans [#154](https://github.com/eric-faure-dunand/AREA/issues/154)**

| # | Comportement | Cas à couvrir |
|---|---|---|
| B4 | **Refus des références hors clés déclarées** (section 4) | Acceptée : référence vers une clé déclarée d'un nœud antérieur (`{{ trigger.title }}`). Refusées à l'enregistrement : clé non déclarée (`{{ trigger.inconnue }}`), nœud postérieur ou inexistant, référence mal formée ; réponse `422 WORKFLOW_INVALID` dont `details` nomme le nœud, le paramètre et la règle (`REFERENCE_UNKNOWN_KEY`, `REFERENCE_TO_LATER_NODE`, `REFERENCE_UNKNOWN_NODE`, `REFERENCE_MALFORMED`) |
| B5 | **Valeur absente à l'exécution** (section 4, *Échecs* ci-dessus) | Une clé utilisée manque dans les données reçues (par exemple pas d'`url`) : l'étape échoue avec l'erreur `MISSING_KEY` et le nom de la clé, le run s'arrête, les nœuds suivants ne s'exécutent pas, l'erreur est visible dans l'historique. Succès : avec toutes les clés, le message reçoit les valeurs substituées |
| B6 | **Exécution de bout en bout** | Avec un service NASA et un service Discord **simulés** : un APOD image produit le message avec l'image ; un APOD vidéo produit le message avec le lien ; le run et ses étapes sont enregistrés avec leur statut |
| B7 | **Run à l'activation** (*Action* ci-dessus) | Activer le workflow lance un run avec l'APOD du jour ; désactiver puis réactiver ne relance pas de run pour un APOD déjà traité |
| B8 | **Échec de Discord visible** (*Échecs* ci-dessus) | Discord simulé refuse le message (webhook supprimé) ou ne répond pas : l'étape échoue, le run s'arrête, l'erreur apparaît dans l'historique ; aucune reprise automatique au MVP |
| B9 | **Workflow désactivé** (H4 de [HOOKS_TASKS.md](../Backend/tasks/HOOKS_TASKS.md)) | Un nouvel APOD arrive alors que le workflow est désactivé : aucun run n'est créé ; après réactivation, B7 s'applique |

**Non retenus au MVP :** la substitution sûre (un contenu qui ressemble à du code reste du texte), reprise avec les tests des données entre nœuds (DF6 de [DATA_FLOW_TASKS.md](../Backend/tasks/DATA_FLOW_TASKS.md)) ; l'accès réservé au propriétaire du workflow, couvert à terme par les tests des comptes (U8, U15 de [ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md)).

### 6.2 Final : « Review demandée »

**Gain pour l'utilisateur :** quand on lui demande une review sur GitHub, le développeur n'a plus à surveiller ses notifications ni à organiser son temps à la main. Une review urgente (PR vers la branche de production) est signalée partout et bloquée dans son agenda ; une review normale lui envoie simplement un message.

**Pourquoi ce scénario :** il répond au besoin réel de l'équipe, qui travaille avec des PR relues obligatoirement (voir [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md)). La démonstration se fait sur le dépôt du projet, avec de vraies PR.

```text
[trigger] GitHub : review demandée
    │
[node_1] condition : {{ trigger.base_branch }} equals "prod"
    ├── oui → [node_2] Discord : envoyer un message
    │         → [node_3] Google Calendar : créer un événement
    │         → [node_4] GitHub : commenter la PR
    │         → [node_5] Gmail : envoyer un mail
    └── non → [node_6] Discord : envoyer un message
```

| Nœud | Type | Brique | Paramètres saisis par l'utilisateur |
|---|---|---|---|
| `trigger` | trigger | GitHub · review demandée | dépôt à surveiller |
| `node_1` | condition | — | `{{ trigger.base_branch }}` `equals` `"prod"` |
| `node_2` | reaction | Discord · envoyer un message | `🚨 Review urgente : {{ trigger.pr_title }} par {{ trigger.author }} {{ trigger.pr_url }}` |
| `node_3` | reaction | Google · créer un événement | titre : `Review PR #{{ trigger.pr_number }}` ; début : dans 1 h ; durée : 30 min |
| `node_4` | reaction | GitHub · commenter une PR | `Review prévue aujourd'hui : {{ node_3.event_url }}` |
| `node_5` | reaction | Google · envoyer un mail | à : moi-même ; objet : `Review urgente : {{ trigger.pr_title }}` ; corps : lien de la PR et de l'événement |
| `node_6` | reaction | Discord · envoyer un message | `Nouvelle review : {{ trigger.pr_title }} {{ trigger.pr_url }}` |

**Ce que ce scénario démontre :**

- **4 nœuds de réaction** enchaînés dans la branche « oui » (`node_2` à `node_5`), sur 3 services différents ;
- une donnée produite par une **réaction** et réutilisée plus loin (`{{ node_3.event_url }}` dans `node_4`), pas seulement des données du trigger ;
- une condition dont les deux branches sont utiles.

## 7. Exemples de combinaisons utiles

Ces exemples illustrent ce qu'un utilisateur peut construire. Ils servent à la documentation et à vérifier que chaque service a un usage réel ; ils ne sont pas proposés tout faits par la plateforme.

| Besoin de l'utilisateur | Ce qu'il peut assembler |
|---|---|
| Ne plus se faire surprendre par la pluie sur le trajet | Météo · pluie prévue → condition `{{ trigger.precipitation_probability }}` greater_than 60 → oui : Discord · envoyer un message |
| Ne pas rater un mail de l'école | Google · nouveau mail → condition `{{ trigger.sender }}` contains `"@epitech.eu"` → oui : Discord · envoyer un message → Google · créer un événement « Répondre au mail » |
| Voir ses issues dans son agenda | GitHub · nouvelle issue → Google · créer un événement |
| Être prévenu d'une échéance là où l'on est déjà | Google · événement qui commence bientôt → Discord · envoyer un message |
| Répondre vite aux commentaires Instagram | Instagram · nouveau commentaire → Discord · envoyer un message |
| Partager la photo de l'espace sur son compte | NASA · nouvelle photo → condition image → oui : Instagram · publier la photo |

## 8. Dépendances et risques

| Point | Détail |
|---|---|
| Noms provisoires | Les Actions, REActions et clés de la section 3 sont à confirmer dans #4 |
| Discord en trigger | Non proposé pour l'instant : la détection de messages demande un bot (voir [SERVICES_SELECTION.md](SERVICES_SELECTION.md#5-risques)) |
| Compatibilité des types | Une clé peut être incompatible avec un paramètre (une vidéo envoyée comme image à Instagram) : la condition permet à l'utilisateur de filtrer, et l'erreur d'exécution apparaît dans l'historique |
| Démonstration du Final | Elle dépend de GitHub, Google et Discord le jour J : préparer une PR de test vers `prod` et enregistrer une vidéo de secours |
