# Proposition méthode de gestion de projet proposition Soha

## 1. Organisation concrète

### 1.1 Calendrier d'un sprint (1 semaine)

| Jour | Cérémonie | Durée | Contenu |
|---|---|---|---|
| Lundi | **Sprint planning** | 45 min | Choix de l'objectif du sprint, sélection et estimation des tâches, assignation, dépendances |
| Lundi → jeudi | **Daily asynchrone** | quelques lignes | Fait / prévu / blocages, posté dans le canal de l'équipe |
| Vendredi | **Sprint review** | 30 min | Démonstration de l'incrément, chacun explique sa contribution |
| Vendredi | **Rétrospective** | 15 min | Ce qui a marché, ce qui bloque, actions suivies au sprint suivant |

Le Sprint 0 (semaine 1) est consacré au livrable du Plan : documents de sélection technologique (front, back, persistance), sélection des features additionnelles, questions architecturales, découpage des tâches et méthode.

### 1.2 Backlog et board (GitHub Projects)

- **Backlog** : issues GitHub.
- **Labels** : `server`, `web`, `mobile`, `docs`, `feature:<ID>` (par exemple `feature:ENG-RETRY`), `blocked`.
- **Champs personnalisés** : Points (Fibonacci : 1, 2, 3, 5, 8, 13), Sprint, Assigné, Dépendance.
- **Colonnes** : `Backlog` → `Sprint` → `In progress` → `Review` → `Done`.
- **Vues** : backlog priorisé, board du sprint courant, vue par personne (contrôle de la répartition), vue Insights (burndown).

### 1.3 Estimation

- Échelle de Fibonacci : 1, 2, 3, 5, 8, 13.
- Une tâche de 13 points ou plus est redécoupée avant d'entrer dans un sprint.
- La vélocité est mesurée à partir du Sprint 1 et sert à calibrer les sprints suivants.

### 1.4 Definition of Done

Une tâche est terminée lorsque :

- le code est relu et approuvé par **1 reviewer** via une pull request ;
- le linter, les tests et le build passent en CI ;
- la description OpenAPI est à jour si un endpoint change ;
- la documentation concernée (README, HOWTOCONTRIBUTE, décisions d'architecture) est mise à jour ;
- les critères d'acceptation de l'issue sont observables et démontrables.

### 1.5 Gestion du changement

Toute évolution du plan (backlog, sélection de features, décision technique) est tracée avec :

1. la raison et la preuve qui l'ont provoquée ;
2. les conséquences et le coût de la décision ;
3. la date et le sprint concerné.

Ces éléments alimentent l'analyse écrite des changements au MVP et le post-mortem final.

## 2. Décisions d'architecture dans le processus Scrum

### 2.1 Quand une décision est tracée

Une décision d'architecture est consignée dès qu'elle touche l'un de ces points :

- le choix d'une technologie (front, back, persistance, mobile) ;
- le modèle de workflow, de hooks ou de persistance ;
- l'authentification et le stockage des identifiants délégués (OAuth2 / OIDC) ;
- le contrat OpenAPI ;
- la décomposition des conteneurs Docker Compose.

### 2.2 Cycle de vie

1. **Proposition** : le membre concerné ouvre une issue `adr` ou une PR de documentation pendant le sprint.
2. **Validation** : décision prise en sprint planning (ou en review si urgente), relue par 1 reviewer comme toute PR.
3. **Enregistrement** : fichier dans `docs/architecture/decisions/`, statut `Proposée` → `Acceptée`.
4. **Révision** : si une preuve invalide la décision, un nouvel enregistrement la remplace (statut `Remplacée par ADR-XXX`) avec la raison et le coût du changement. L'ancien reste dans l'historique.
5. **Bilan** : les révisions alimentent l'analyse des changements au MVP et le post-mortem.

### 2.3 Modèle d'enregistrement

Fichier `docs/architecture/decisions/ADR-XXX-titre-court.md` :

    # ADR-XXX : Titre

    - Statut : Proposée | Acceptée | Remplacée par ADR-YYY
    - Date / Sprint :
    - Auteur(s) :

    ## Besoin
    ## Alternatives considérées
    ## Preuves (POC, benchmarks, liens vers le code d'exploration)
    ## Décision
    ## Compromis et conséquences
    ## Résultat observé (à compléter après mise en œuvre)

Ce format reprend le plan de défense individuelle attendu au Final : besoin, alternatives, preuves, décision, compromis, résultat observé.

### 2.4 Lien avec la Definition of Done

Toute PR qui change l'architecture référence l'ADR correspondant. Sans ADR, la tâche n'est pas terminée.
