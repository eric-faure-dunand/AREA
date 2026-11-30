# Définition des workflows

## 1. Ce que demande le sujet

- Chaque workflow fait **gagner du temps ou de l'effort** à l'utilisateur : enchaîner des services juste parce que c'est possible n'apporte rien.
- Une **AREA** (1 Action → 1 REAction) est le plus petit workflow possible.
- La chaîne normale est **linéaire**.
- Au plus **une condition**, à **deux branches**, jamais imbriquée.
- Les branches **terminent** le workflow et ne fusionnent pas.
- Un workflow sans condition ou avec une seule réaction reste valide.
- **MVP** : un workflow qui tourne de bout en bout avec 1 trigger, au moins 2 reactions et 1 condition.
- **Final** : un workflow utile avec **au moins 4 nœuds de réaction**, démontré et expliqué. Le modèle de données ne doit pas fixer 4 comme maximum.

## 2. Règles retenues pour les points non précisés par le sujet

Ces règles reprennent les propositions de [PropositionArchi_Soha.md](archi/PropositionArchi_Soha.md#41-modèle-de-workflow) et s'appliquent à tous les workflows de ce document.

| Point | Règle retenue |
|---|---|
| Branche vide | **Valide** : le workflow s'arrête simplement de ce côté |
| Opérateurs de condition | Liste fermée (`equals`, `contains`, `greater_than`, `less_than`), sans code écrit par l'utilisateur |
| Données entre nœuds | Référence `{{ nœud.clé }}` vers un nœud **antérieur** et une clé **déclarée** par son type ; sinon l'enregistrement est refusé |
| Valeur absente à l'exécution | L'étape passe en échec avec le nom de la clé manquante, le run s'arrête, l'erreur apparaît dans l'historique |

## 3. Workflow du MVP : « Photo de l'espace du jour »

**Gain pour l'utilisateur :** chaque jour, il reçoit la photo astronomique de la NASA et son explication dans son salon Discord, sans aller sur le site. Quand la NASA publie une vidéo à la place d'une photo, il reçoit le lien au lieu d'une image cassée.

**Pourquoi ce choix pour le MVP :** il n'utilise que deux connecteurs parmi les plus simples (NASA, avec une clé d'API côté serveur, et Discord, dont l'envoi passe par un webhook autorisé en OAuth2). Le MVP démontre ainsi le moteur (trigger, condition, deux branches, données entre nœuds) sans dépendre des validations Google ou Instagram.

```text
[trigger] NASA : nouvelle photo du jour
    │
[node_1] condition : {{ trigger.media_type }} equals "image"
    ├── oui → [node_2] Discord : envoyer un message avec image
    └── non → [node_3] Discord : envoyer un message
```

| Nœud | Type | Service | Paramètres |
|---|---|---|---|
| `trigger` | trigger | NASA · nouvelle photo du jour | — (publie `title`, `media_type`, `url`, `explanation`, `date`) |
| `node_1` | condition | — | `{{ trigger.media_type }}` `equals` `"image"` |
| `node_2` | reaction | Discord · envoyer un message | texte : `🔭 {{ trigger.title }}` ; image : `{{ trigger.url }}` |
| `node_3` | reaction | Discord · envoyer un message | texte : `🎬 Aujourd'hui c'est une vidéo : {{ trigger.title }} {{ trigger.url }}` |

**Ce que le MVP démontre :** 1 trigger, 2 reactions, 1 condition à deux branches, et la substitution de données (`{{ trigger.title }}`, `{{ trigger.url }}`).

**Évolution prévue au Final :** la branche « oui » publie aussi la photo sur Instagram, avec le titre en légende (voir section 5).

## 4. Workflow du rendu final : « Review demandée »

**Gain pour l'utilisateur :** quand on lui demande une review sur GitHub, le développeur n'a plus à surveiller ses notifications ni à organiser son temps à la main. Une review urgente (PR vers la branche de production) est signalée partout et bloquée dans son agenda ; une review normale lui envoie simplement un message.

**Pourquoi ce choix :** il répond au besoin réel de l'équipe, qui travaille avec des PR relues obligatoirement (voir [HOWTOCONTRIBUTE.md](HOWTOCONTRIBUTE.md)). La démonstration se fait sur le dépôt du projet, avec de vraies PR.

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

| Nœud | Type | Service | Paramètres |
|---|---|---|---|
| `trigger` | trigger | GitHub · review demandée | dépôt à surveiller (publie `pr_number`, `pr_title`, `pr_url`, `author`, `base_branch`) |
| `node_1` | condition | — | `{{ trigger.base_branch }}` `equals` `"prod"` |
| `node_2` | reaction | Discord · envoyer un message | `🚨 Review urgente : {{ trigger.pr_title }} par {{ trigger.author }} {{ trigger.pr_url }}` |
| `node_3` | reaction | Google Calendar · créer un événement | titre : `Review PR #{{ trigger.pr_number }}` ; début : dans 1 h ; durée : 30 min (publie `event_url`) |
| `node_4` | reaction | GitHub · commenter la PR | `Review prévue aujourd'hui : {{ node_3.event_url }}` |
| `node_5` | reaction | Gmail · envoyer un mail | à : moi-même ; objet : `Review urgente : {{ trigger.pr_title }}` ; corps : lien de la PR et de l'événement |
| `node_6` | reaction | Discord · envoyer un message | `Nouvelle review : {{ trigger.pr_title }} {{ trigger.pr_url }}` |

**Ce que ce workflow démontre :**

- **4 nœuds de réaction** enchaînés dans la branche « oui » (`node_2` à `node_5`), sur 3 services différents ;
- une donnée produite par une **réaction** et réutilisée plus loin (`{{ node_3.event_url }}` dans `node_4`), pas seulement des données du trigger ;
- une condition dont les deux branches sont utiles.

## 5. Autres workflows proposés

Chaque service de la sélection est utilisé dans au moins un workflow utile.

| Nom | Trigger | Condition | Réactions | Gain pour l'utilisateur |
|---|---|---|---|---|
| **Photo de l'espace partagée** (évolution du MVP) | NASA · nouvelle photo du jour | `media_type` equals `"image"` | oui : Discord (image) → Instagram (publier la photo, légende = titre) ; non : Discord (lien) | Le compte Instagram publie chaque jour un contenu de qualité sans effort |
| **Pluie demain matin** | Météo · prévision du jour | probabilité de pluie greater_than 60 | oui : Discord (« prends un parapluie ») → Google Calendar (rappel 10 min plus tôt) ; non : rien | Ne plus se faire surprendre par la pluie sur le trajet |
| **Mail important** | Gmail · nouveau mail | expéditeur contains `"@epitech.eu"` | oui : Discord (alerte) → Google Calendar (événement « Répondre au mail ») ; non : rien | Ne pas rater un mail de l'école noyé parmi les autres |
| **Issue assignée** (AREA) | GitHub · issue assignée à moi | — | Google Calendar (créer un événement) | La tâche apparaît dans l'agenda sans la recopier |
| **Rappel d'échéance** (AREA) | Google Calendar · événement dans 30 min | — | Discord (rappel) | Être prévenu là où l'on est déjà |
| **Nouveau commentaire Instagram** (AREA) | Instagram · nouveau commentaire | — | Discord (message avec le commentaire) | Répondre vite sans garder l'application ouverte |

## 6. Couverture des services

| Service | Utilisé comme trigger dans | Utilisé comme réaction dans |
|---|---|---|
| GitHub | Review demandée, Issue assignée | Review demandée |
| Discord | — | Tous les workflows |
| Google (Gmail + Calendar) | Mail important, Rappel d'échéance | Review demandée, Pluie demain matin, Mail important, Issue assignée |
| Instagram | Nouveau commentaire Instagram | Photo de l'espace partagée |
| Météo | Pluie demain matin | — |
| NASA | Photo de l'espace du jour, Photo de l'espace partagée | — |

## 7. Dépendances et risques

| Point | Détail |
|---|---|
| Noms provisoires | Les Actions, REActions et clés (`media_type`, `base_branch`, `event_url`…) sont à confirmer dans #4 |
| Discord en trigger | Non utilisé : la détection de messages demande un bot (voir [SERVICES_SELECTION.md](SERVICES_SELECTION.md#5-risques)) |
| Démonstration du Final | Elle dépend de GitHub, Google et Discord le jour J : préparer une PR de test vers `prod` et enregistrer une vidéo de secours |
| Instagram | La publication exige un compte Créateur déclaré comme testeur (voir [SERVICES_SELECTION.md](SERVICES_SELECTION.md#5-risques)) |
