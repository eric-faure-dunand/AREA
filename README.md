# AREA : Action–REAction

> **Dépôt de travail de l'équipe :** https://github.com/eric-faure-dunand/AREA
>
> **Suivi des tâches (GitHub Project) :** https://github.com/users/eric-faure-dunand/projects/5
>
> Le code, la documentation, les issues, les pull requests et le suivi des tâches sont sur GitHub.

AREA est une plateforme d'automatisation : l'utilisateur relie ses comptes (GitHub, Discord, Google, Instagram…) et construit lui-même des **workflows**. Un événement sur un service (**Action**, par exemple « la NASA publie la photo du jour ») déclenche une ou plusieurs réactions sur d'autres services (**REActions**, par exemple « envoyer l'image sur Discord »).

Le produit se compose de trois parties :

| Partie | Rôle |
|---|---|
| **Serveur** | Toute la logique : comptes, connexion aux services, exécution des workflows. Expose une API HTTP décrite en OpenAPI |
| **Client web** | Création et modification des workflows (builder), gestion du compte et des services |
| **Client mobile** (Android) | Consulter les workflows, les activer ou les désactiver, voir ce qu'ils ont fait |

## État du projet

Phase **Plan** (Sprint 0) : périmètre, sélection des technologies et découpage en tâches. Les instructions d'installation et de lancement seront ajoutées une fois la stack retenue et testée (voir [README_TASKS.md](doc/managment/tasks/README_TASKS.md)).

## Équipe

| Membre | Rôle principal |
|---|---|
| Eric | Serveur · Product Owner |
| Ana | Serveur |
| Soha | Client web · Scrum Master |
| Florent | Client web |
| Hilal | Client mobile |

## Documentation

| Sujet | Documents |
|---|---|
| Contribuer (branches, commits, pull requests) | [HOWTOCONTRIBUTE.md](doc/HOWTOCONTRIBUTE.md) |
| Gestion de projet | [Méthode (Scrum)](doc/managment/METHOD.md) · [Outils](doc/managment/TOOLS.md) · [Responsabilités](doc/managment/OWNERSHIP.md) · [Plan des livrables](doc/managment/AREA-final-deliverables-plan.md) · [Listes de tâches](doc/managment/tasks/) |
| Périmètre du produit | [Services](doc/selection/SERVICES_SELECTION.md) · [Actions et REActions](doc/ACTIONS_REACTIONS.md) · [Workflows](doc/architecture/WORKFLOWS.md) · [Tâches des connecteurs](doc/CONNECTOR.md) |
| Features additionnelles | [Sélection](doc/selection/FEATURE_SELECTION.md) · [Catalogue](doc/selection/FEATURECATALOGUE.md) |
| Sélection des technologies | [Front-end](doc/selection/technologies/FRONTEND.md) ([PoC](doc/selection/technologies/FRONTEND_POC.md), [choix](doc/selection/technologies/FRONTEND_SELECTION.md)) · [Back-end](doc/Backend/BACKEND_CANDIDATES.md) · [Persistance](doc/selection/technologies/PERSISTENCE.md) |
| Propositions d'architecture | [Ana](doc/architecture/proposals/PropositionArchi_Ana.md) · [Eric](doc/architecture/proposals/PropositionArchi_Eric.md) · [Florent](doc/architecture/proposals/PropositionArchi_Florent.md) · [Hilal](doc/architecture/proposals/PropositionArchi_Hilal.md) · [Soha](doc/architecture/proposals/PropositionArchi_Soha.md) |
| Qualité | [Intégration continue](doc/quality/CI.md) · [Workflows GitHub (notifications, miroir Epitech)](doc/quality/Workflows.md) |
