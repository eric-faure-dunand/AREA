# Outils d'organisation

Ce document présente les outils retenus pour organiser le travail de l'équipe, ainsi que les alternatives étudiées et les raisons de ces choix.

## Sommaire

1. [Résumé](#résumé)
2. [Gestion de projet : GitHub Projects](#gestion-de-projet--github-projects)
3. [Communication : Discord](#communication--discord)

## Résumé

| Besoin | Outil retenu | Alternatives étudiées |
| ------ | ------------ | --------------------- |
| Gestion de projet | **GitHub Projects** (projet `ActionREAction`) | Jira, Trello, Notion, Linear |
| Communication | **Discord** | Slack, Microsoft Teams, Mattermost |

## Gestion de projet : GitHub Projects

### Choix retenu : GitHub Projects

Le code est déjà hébergé sur GitHub : utiliser **GitHub Projects** évite d'ajouter un outil supplémentaire.

- **Aucune connexion à configurer** : le projet est directement relié au dépôt, aux issues, aux pull requests et aux milestones.
- **Pas de compte supplémentaire** : les membres de l'équipe utilisent leur compte GitHub.
- **Issues et PR synchronisées** : une issue liée à une PR est fermée en même temps que la PR est mergée, sans action manuelle.
- **Un seul endroit** pour le code, les revues et le suivi des tâches.

Le projet dédié s'appelle **`ActionREAction`**. Il doit être sélectionné sur chaque PR (voir [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#renseigner-la-pr-sur-github)).

### Alternatives étudiées

| Outil | Points forts | Pourquoi il n'a pas été retenu |
| ----- | ------------ | ------------------------------ |
| **Jira** | Très complet, workflows et rapports avancés | Plus lourd que nécessaire pour l'équipe ; compte séparé et intégration GitHub à configurer |
| **Trello** | Simple et rapide à prendre en main (kanban) | Outil externe à relier à GitHub ; peu adapté au suivi d'issues, de PR et de milestones |
| **Notion** | Flexible, mêle documentation et suivi de tâches | Outil externe sans lien natif avec les issues et PR ; les tâches risquent d'être dupliquées |
| **Linear** | Interface rapide, pensée pour les équipes de développement | Compte et synchronisation GitHub à mettre en place ; offre gratuite limitée |

> **Décision : GitHub Projects.** Les autres outils sont intéressants, mais aucun n'apporte assez pour justifier un outil de plus à connecter à GitHub.

## Communication : Discord

### Choix retenu : serveur Discord

Un **serveur Discord** sert d'outil de communication de l'équipe.

- **Notifications automatiques via webhook** : l'intégration entre GitHub et Discord permet de notifier l'équipe en cas de pull request, etc., directement dans un salon.
- **Grande flexibilité** : salons textuels et vocaux, bots, intégrations et webhooks, plus souples que dans d'autres applications de communication.
- **Gratuit** et simple à mettre en place.

### Alternatives étudiées

| Outil | Points forts | Pourquoi il n'a pas été retenu |
| ----- | ------------ | ------------------------------ |
| **Slack** | Référence en entreprise, nombreuses intégrations | Historique des messages limité sur l'offre gratuite |
| **Microsoft Teams** | Visio et documents intégrés | Dépend d'un compte et d'un environnement Microsoft ; moins souple pour les webhooks |
| **Mattermost** | Open source, auto-hébergeable | Nécessite de gérer un serveur ; plus de maintenance pour un petit projet |

> **Décision : Discord.** Il couvre tous les besoins de communication de l'équipe et reçoit directement les notifications GitHub.
