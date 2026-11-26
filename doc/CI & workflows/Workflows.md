# Workflows GitHub

Ce document décrit les workflows GitHub Actions automatisant la vie du dépôt : notifications Discord et mirroring vers le dépôt Epitech. Les CI de lancement et de test sont décrites dans [CI.md](CI.md).

## Sommaire

1. [Vue d'ensemble](#vue-densemble)
2. [Notifications Discord](#notifications-discord)
3. [Mirroring vers le dépôt Epitech](#mirroring-vers-le-dépôt-epitech)

## Vue d'ensemble

| Workflow | Fichier | Déclencheur | Rôle |
| -------- | ------- | ----------- | ---- |
| Notifications Discord | [discord.yml](../../.github/workflows/discord.yml) | Demande ou retrait de review, review soumise, PR fermée | Prévenir reviewers et auteurs sur Discord |
| Mirroring | [mirror.yml](../../.github/workflows/mirror.yml) | PR mergée sur `prod` | Copier le code vers le dépôt Epitech `AREA` |

## Notifications Discord

Ces notifications utilisent un **webhook Discord** (voir le choix de Discord dans [tools.md](../Orga/tools.md#communication--discord)). Chaque personne concernée est mentionnée directement dans le salon.

### Messages envoyés

| Événement | Message | Destinataire |
| --------- | ------- | ------------ |
| **Review demandée** sur une PR | « Tu as une PR à review ! » avec le titre, le lien de la PR et la personne qui a fait la demande | Le **reviewer** |
| **Review soumise : approuvée** | ✅ « Ta PR a été approuvée par … » | L'**auteur de la PR** |
| **Review soumise : changements demandés** | 🔁 « … demande des changements sur ta PR » | L'**auteur de la PR** |

L'auteur est donc prévenu dans les deux cas : PR **validée** ou PR **à modifier**.

### Suppression des notifications

Les notifications ne polluent pas le salon : elles disparaissent quand elles ne sont plus utiles.

| Événement | Messages supprimés |
| --------- | ------------------ |
| Demande de review **retirée** | Le message envoyé au reviewer |
| Review **soumise** par un reviewer | La demande de review envoyée à ce reviewer (remplacée par la notification à l'auteur) |
| Review **redemandée** | L'ancien message, remplacé par un nouveau |
| **PR fermée ou mergée** | **Tous** les messages liés à la PR |

Un simple commentaire de review (sans approbation ni demande de changements) est **ignoré**.

### Fonctionnement et configuration

- Le workflow garde la trace des messages envoyés dans un **commentaire caché** sur la PR (`<!-- discord-pr-state ... -->`). **Ne pas le supprimer** : il est retiré automatiquement à la fermeture de la PR.
- Deux *secrets* du dépôt sont nécessaires :

  | Secret | Contenu |
  | ------ | ------- |
  | `DISCORD_WEBHOOK_URL` | URL du webhook du salon Discord |
  | `DISCORD_MAP` | Correspondance JSON entre login GitHub et ID Discord, ex. `{"login-github": "123456789012345678"}` |

- **Pour être notifié**, son login GitHub doit être présent dans `DISCORD_MAP`. Sinon, aucune mention n'est envoyée. Il en va de même quand la review est demandée à une **équipe** plutôt qu'à une personne.

## Mirroring vers le dépôt Epitech

Le code du projet est copié automatiquement vers le **dépôt Epitech `AREA`** (`EpitechPGE3-2026/G-YEP-500-NCE-5-1-area-1`, branche `main`) à chaque **merge d'une PR sur `prod`**.

### Quand le mirroring se déclenche

| Cas | Mirroring |
| --- | --------- |
| PR **mergée** sur `prod` | ✅ Oui |
| PR fermée **sans merge** | ❌ Non |
| PR mergée sur `dev` ou une autre branche | ❌ Non |

Seul le code validé et stable de `prod` arrive donc sur le dépôt Epitech. Pour savoir comment arriver sur `prod` (PR depuis `dev`, 2 reviewers), voir [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#ajouter-une-feature).

### Ce que fait le workflow

1. Récupère le dépôt avec tout son historique.
2. Configure l'accès SSH grâce au secret `SSH_PRIVATE_KEY` (clé autorisée à écrire sur le dépôt Epitech).
3. Clone le dépôt Epitech.
4. Synchronise le contenu de ce dépôt vers le clone, **sans le dossier `.git`**.
5. Crée un commit au nom de la personne qui a déclenché le workflow, avec le message :

   ```text
   mirror(Server): #<n° de la PR> - <titre de la PR>
   ```

6. Pousse le commit sur `main` du dépôt Epitech. S'il n'y a aucun changement, rien n'est poussé.

> **Attention :** la synchronisation utilise l'option `--delete`. Le dépôt Epitech devient une **copie exacte** de ce dépôt : tout fichier qui n'existe que sur le dépôt Epitech est **supprimé** au prochain mirroring.
