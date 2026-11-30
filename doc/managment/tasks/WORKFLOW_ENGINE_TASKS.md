# Plan des tâches : moteur de workflow et validation

## 1. Périmètre

Ce plan couvre le modèle de définition d'un workflow, sa validation à l'enregistrement et son exécution côté serveur. La logique métier doit être testable indépendamment du framework HTTP et des fournisseurs externes.

Les règles fonctionnelles déjà décrites dans [WORKFLOWS.md](../../architecture/WORKFLOWS.md) sont le point de départ : un trigger en premier, une chaîne linéaire, au plus une condition à deux branches sans fusion, au moins une réaction et aucun maximum structurel. Une branche vide est valide. Le scénario du rendu final comprend au moins quatre réactions. Les clés des Actions et REActions sont répertoriées dans [ACTIONS_REACTIONS.md](../../ACTIONS_REACTIONS.md), et seront raccordées aux contrats effectivement livrés par les connecteurs.

Ce plan ne redéfinit pas les connecteurs de l'issue [#34](https://github.com/eric-faure-dunand/AREA/issues/34), la détection des événements et l'ordonnancement des hooks de l'issue [#35](https://github.com/eric-faure-dunand/AREA/issues/35), ni les autorisations et credentials délégués de l'issue [#33](https://github.com/eric-faure-dunand/AREA/issues/33). L'issue [#36](https://github.com/eric-faure-dunand/AREA/issues/36) dépend de #5, dont la définition des workflows a été fusionnée dans `dev` par la PR #72.

## 2. Décisions et règles de référence

- **Déjà décidé :** la branche d'une condition peut être vide; le workflow s'arrête sur cette branche. Le modèle ne fixe pas de maximum de réactions. Ces règles viennent de [WORKFLOWS.md](../../architecture/WORKFLOWS.md).
- **À décider en équipe :** frontières et interfaces du moteur selon la technologie serveur retenue, format/version de la définition, et contrats entre le moteur, la persistance et les connecteurs. Les propositions de [PropositionArchi_Soha.md](../../architecture/proposals/PropositionArchi_Soha.md) et [PropositionArchi_Eric.md](../../architecture/proposals/PropositionArchi_Eric.md) divergent sur la stack; l'issue [#14](https://github.com/eric-faure-dunand/AREA/issues/14) est encore ouverte. Aucun langage, ORM ou framework n'est donc imposé ici.
- **Règles de validation :** un seul trigger en première position; au moins une réaction; au plus une condition avec deux successeurs, sans imbrication ni fusion; références de données uniquement vers un nœud antérieur et une clé déclarée; paramètres substitués comme données, jamais évalués comme du code.
- **Exécution :** parcourir les nœuds dans l'ordre, ne suivre que la branche choisie, publier les sorties déclarées et arrêter le run sur une erreur conformément à la politique de [WORKFLOWS.md](../../architecture/WORKFLOWS.md).

## 3. Tâches

Estimations en story points (Fibonacci), proposées pour le planning. Responsables et sprints restent à valider selon la sélection technologique, la capacité réelle de l'équipe et le calendrier.

### A. Cadrage et contrat (Sprint 0)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| ME1 | Définir les frontières du moteur, ses interfaces avec la persistance et les connecteurs, et le contrat versionné d'une définition de workflow ; consigner les décisions dans un ADR après la sélection serveur | 2 | Eric et Ana | 0 | #14, #5, choix de persistance | L'ADR est validé par l'équipe, s'appuie sur le choix serveur réel et décrit comment le moteur reste isolé du framework HTTP et des fournisseurs |

### B. Modèle et validation (Sprints 1 et 2)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| ME2 | Définir le modèle typé et versionné des nœuds `trigger`, `reaction` et `condition`, des paramètres et des successeurs, puis le valider aux frontières du serveur | 3 | Ana | 1 | ME1, choix de persistance | Une définition valide se sérialise et se relit sans perte ; le modèle permet une chaîne de réactions de longueur non bornée et représente les deux branches sans fusion |
| ME3 | Implémenter la validation structurelle de la définition à la création et à la modification | 3 | Eric | 1 | ME2, règles de [WORKFLOWS.md](../../architecture/WORKFLOWS.md) | Les définitions invalides sont refusées avec une erreur liée au nœud fautif : trigger manquant ou multiple, réaction manquante, condition imbriquée ou incomplète, branche fusionnée ou structure cyclique ; une branche vide est acceptée |
| ME4 | Valider les opérateurs de condition et les références de données dans les paramètres | 3 | Ana | 2 | ME2, ME3, catalogue des clés de #34 | Seules les références vers un nœud antérieur et une clé déclarée sont acceptées ; les opérateurs sont dans la liste fermée du contrat ; une clé absente ou inconnue est signalée sans exécuter de contenu utilisateur |
| ME5 | Exposer la validation à l'API d'enregistrement et documenter les erreurs de validation dans l'OpenAPI | 2 | Eric | 2 | ME3, ME4, contrat API de #14 | Toute création ou modification invalide est refusée avant persistance avec une réponse d'erreur stable identifiant le nœud et la règle fautive ; une définition valide peut être enregistrée |

### C. Exécution du moteur (Sprints 2 et 3)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| ME6 | Implémenter l'interpréteur indépendant du framework : démarrer au trigger reçu, parcourir les réactions dans l'ordre, évaluer la condition et terminer sur la branche choisie | 5 | Eric | 2 | ME1 à ME4, événement fourni par #35, interfaces des connecteurs de #34 | Des tests du moteur sans serveur HTTP ni appels réels aux fournisseurs démontrent une chaîne linéaire, chacune des branches, une branche vide et une séquence de plus de quatre réactions |
| ME7 | Relier le moteur à la persistance des exécutions et des étapes, avec sorties publiées et erreurs observables dans l'historique | 3 | Ana | 2 | ME2, ME6, modèle de persistance | Un run conserve son statut et les résultats déclarés de chaque étape ; si une référence manque ou une étape échoue, le run s'arrête avec un motif documenté et les nœuds suivants ne s'exécutent pas |
| ME8 | Ajouter des tests unitaires et d'intégration pour le modèle, la validation à l'enregistrement et l'exécution | 3 | Ana, relecture Eric | 3 | ME3 à ME7 | La suite couvre des définitions valides et invalides, les références de key paths, les opérateurs permis, les sorties des réactions, les deux branches, l'arrêt sur erreur et une chaîne d'au moins six réactions |

### D. Démonstration et documentation (Sprint 3 / Final)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| ME9 | Exécuter de bout en bout le workflow MVP de la photo NASA, depuis l'événement fourni par les hooks jusqu'à la REAction Discord, avec sa condition et ses deux branches | 3 | Eric et Ana | 3 | ME5 à ME8, #35, connecteurs NASA et Discord de #34, connexion Discord de #33 | Le scénario de [WORKFLOWS.md](../../architecture/WORKFLOWS.md) tourne sans client ouvert et laisse des étapes consultables ; le test couvre une photo et une vidéo |
| ME10 | Démontrer le workflow utile du rendu final avec au moins quatre nœuds de réaction sur une branche, sans limite de quatre dans le modèle | 3 | Eric et Ana, validation de l'équipe | Final | ME9, connecteurs correspondants de #34, workflow défini dans #5 | Le workflow « Review demandée » de [WORKFLOWS.md](../../architecture/WORKFLOWS.md) s'exécute avec quatre réactions ou plus sur la branche concernée ; les données produites par une réaction peuvent être réutilisées par une suivante |
| ME11 | Documenter le modèle, les règles de validation, les interfaces du moteur, les erreurs, les résultats des tests et l'ADR retenu | 2 | Ana, relecture Soha | Final | ME1 à ME10 | La documentation correspond à l'implémentation et permet à un membre d'expliquer où sont validées les définitions et comment suivre un run |

**Total proposé : 32 points.** ME1–ME8 couvrent le contrat, la validation et le moteur générique; ME9–ME10 couvrent les exigences de démonstration; ME11 rend les décisions et les preuves défendables.

## 4. Dépendances et risques

| Point | Conséquence pour le plan |
|---|---|
| La sélection technologique serveur (#14) est encore ouverte | ME1 ne fige pas de langage ni de framework et doit être validée à partir du choix réel |
| Les contrats des connecteurs et leurs clés déclarées sont suivis par #34 | ME4 et les tests utilisent leurs contrats livrés ; le moteur ne contient pas une deuxième liste de clés codée en dur |
| La détection et la remise des événements au moteur sont suivies par #35 | Le moteur reçoit un événement déjà identifié ; il ne réimplémente pas le polling ni la déduplication des hooks |
| Les réactions externes peuvent échouer après avoir produit un effet | La progression des étapes est persistée, mais la reprise et l'idempotence de ces effets relèvent d'ENG-RETRY et dépendent des capacités de chaque API |
| Les workflows comprennent des données fournies par des services externes | La validation de structure ne remplace pas la validation des paramètres et des sorties propres à chaque connecteur |
