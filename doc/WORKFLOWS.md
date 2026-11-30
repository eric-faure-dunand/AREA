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

Le serveur vérifie ces règles **à l'enregistrement** : un workflow qui ne les respecte pas est refusé avec un message qui indique le nœud fautif. Les règles reprennent les propositions de [PropositionArchi_Soha.md](archi/PropositionArchi_Soha.md#41-modèle-de-workflow).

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

**Gain pour l'utilisateur :** chaque jour, il reçoit la photo astronomique de la NASA dans son salon Discord, sans aller sur le site. Quand la NASA publie une vidéo à la place d'une photo, il reçoit le lien au lieu d'une image cassée.

**Pourquoi ce scénario pour le MVP :** il n'utilise que deux connecteurs parmi les plus simples (NASA, avec une clé d'API côté serveur, et Discord, dont l'envoi passe par un webhook autorisé en OAuth2). Le MVP démontre ainsi le moteur (trigger, condition, deux branches, données entre nœuds) sans dépendre des validations Google ou Instagram.

```text
[trigger] NASA : nouvelle photo du jour
    │
[node_1] condition : {{ trigger.media_type }} equals "image"
    ├── oui → [node_2] Discord : envoyer un message avec image
    └── non → [node_3] Discord : envoyer un message
```

| Nœud | Type | Brique | Paramètres saisis par l'utilisateur |
|---|---|---|---|
| `trigger` | trigger | NASA · nouvelle photo du jour | — |
| `node_1` | condition | — | `{{ trigger.media_type }}` `equals` `"image"` |
| `node_2` | reaction | Discord · envoyer un message | texte : `🔭 {{ trigger.title }}` ; image : `{{ trigger.url }}` |
| `node_3` | reaction | Discord · envoyer un message | texte : `🎬 Aujourd'hui c'est une vidéo : {{ trigger.title }} {{ trigger.url }}` |

**Ce que le MVP démontre :** 1 trigger, 2 reactions, 1 condition à deux branches, et la substitution de données (`{{ trigger.title }}`, `{{ trigger.url }}`).

### 6.2 Final : « Review demandée »

**Gain pour l'utilisateur :** quand on lui demande une review sur GitHub, le développeur n'a plus à surveiller ses notifications ni à organiser son temps à la main. Une review urgente (PR vers la branche de production) est signalée partout et bloquée dans son agenda ; une review normale lui envoie simplement un message.

**Pourquoi ce scénario :** il répond au besoin réel de l'équipe, qui travaille avec des PR relues obligatoirement (voir [HOWTOCONTRIBUTE.md](HOWTOCONTRIBUTE.md)). La démonstration se fait sur le dépôt du projet, avec de vraies PR.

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
| Ne plus se faire surprendre par la pluie sur le trajet | Météo · pluie prévue → condition `{{ trigger.probability }}` greater_than 60 → oui : Discord · envoyer un message |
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
