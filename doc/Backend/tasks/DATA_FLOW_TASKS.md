# Plan des tâches : données entre nœuds

## 1. Périmètre

Ce plan couvre la déclaration des données publiées par les nœuds, leur référence dans les nœuds suivants, la substitution sûre des valeurs à l'exécution et le traitement d'une valeur absente.

Les règles fonctionnelles sont déjà décrites dans [WORKFLOWS.md](../../architecture/WORKFLOWS.md). Le catalogue des clés d'Actions et de REActions est présenté dans [ACTIONS_REACTIONS.md](../../ACTIONS_REACTIONS.md). Les contrats définitifs devront suivre les connecteurs prévus par l'issue [#34](https://github.com/eric-faure-dunand/AREA/issues/34).

L'issue [#37](https://github.com/eric-faure-dunand/AREA/issues/37) dépend de #5, dont la définition des workflows a été fusionnée dans `dev` par la PR #72. La validation structurelle générale et les key paths sont également planifiés dans [WORKFLOW_ENGINE_TASKS.md](WORKFLOW_ENGINE_TASKS.md), notamment la tâche ME4. Le présent plan ne duplique pas cette implémentation : il précise les contrats et les preuves liés au flux de données.

## 2. Règles et décisions de référence

- Chaque type de nœud déclare les clés qu'il peut publier ; les clés des connecteurs proviennent du catalogue déclaré par le serveur, pas d'une liste ajoutée séparément au moteur ou aux clients.
- Une référence ne peut viser qu'une clé déclarée par un nœud antérieur. Elle est vérifiée à l'enregistrement, avant l'exécution.
- La syntaxe de référence du document de workflows est `{{ trigger.clé }}` ou `{{ node_N.clé }}`.
- Une valeur absente à l'exécution fait échouer l'étape avec le nom de la clé manquante, arrête le run et rend l'erreur visible dans l'historique. Ce comportement est déjà retenu dans [WORKFLOWS.md](../../architecture/WORKFLOWS.md) et dans la tâche ME7 de [WORKFLOW_ENGINE_TASKS.md](WORKFLOW_ENGINE_TASKS.md).
- La substitution remplace uniquement des données. Elle ne doit jamais évaluer du code, des expressions arbitraires ou des fonctions fournies par l'utilisateur.
- Les types exacts, la représentation sérialisée et le format des erreurs de substitution doivent être cohérents avec les schémas des connecteurs et le contrat du moteur; les détails non établis sont à valider avant implémentation, pas à inventer dans ce plan.

## 3. Tâches

Estimations en story points (Fibonacci), proposées pour le planning. Responsables et sprints sont à confirmer selon le choix serveur, le calendrier et la capacité de l'équipe. L'issue #14 sur les candidats serveur est fermée, mais les preuves de sélection (#15) et le document de choix (#16) sont encore en cours ; le contrat ne doit donc pas dépendre d'une technologie supposée.

### A. Contrat et décisions (Sprint 0)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| DF1 | Définir et documenter le contrat des valeurs entre nœuds : types pris en charge, représentation sérialisée, format des références et des erreurs ; vérifier sa compatibilité avec les Actions, REActions et le modèle du moteur | 2 | Ana et Eric | 0 | #5, preuves et choix serveur (#15, #16), ME1/ME2 | Les décisions sont consignées dans le contrat ou l'ADR du moteur ; chaque type a une représentation non ambiguë et aucun langage de gabarit exécutable n'est introduit |

### B. Déclaration et validation à l'enregistrement (Sprints 1 et 2)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| DF2 | Déclarer les clés et leur type dans les contrats des nœuds et le catalogue des connecteurs, y compris les sorties produites par les REActions | 3 | Ana, avec les responsables des connecteurs | 1 | DF1, #34, ME2 | Le moteur et les clients peuvent obtenir depuis le catalogue serveur les clés disponibles et leur type ; le catalogue reflète les connecteurs livrés et n'entretient pas de seconde source en dur |
| DF3 | Couvrir dans la validation à l'enregistrement les références des paramètres vers les sorties déclarées des nœuds antérieurs | 2 | Ana | 2 | DF2, ME3/ME4 | Une clé déclarée d'un nœud antérieur est acceptée ; une clé inconnue, une clé non déclarée par ce type de nœud, un nœud futur ou une référence mal formée sont refusés avant persistance avec une erreur qui indique la référence fautive |

### C. Résolution et exécution sûre (Sprints 2 et 3)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| DF4 | Implémenter une résolution de références limitée au format approuvé, sans `eval` ni exécution d'expressions; transmettre les valeurs résolues aux connecteurs selon le contrat de types | 3 | Eric | 2 | DF1, DF2, ME6 | Une entrée contenant du texte ordinaire et des références valides produit les données attendues ; du contenu ressemblant à du code reste une chaîne inerte et aucun moteur d'expression utilisateur n'est invoqué |
| DF5 | Appliquer à l'exécution le comportement documenté lorsqu'une clé est absente, invalide ou incompatible avec le contrat du nœud consommateur | 2 | Ana | 2 | DF1, DF4, ME7 | L'étape échoue sans substitution partielle, l'erreur identifie la clé ou le type en cause, le run s'arrête et les nœuds suivants ne s'exécutent pas |
| DF6 | Ajouter des tests unitaires et d'intégration pour le contrat, la validation des références, la résolution de valeurs et les erreurs | 3 | Ana, relecture Eric | 3 | DF2 à DF5 | Les tests couvrent les clés déclarées/non déclarées, références antérieures/futures, valeurs contenant du texte de type code, plusieurs références dans un paramètre, valeur absente, erreur de type et arrêt du run |

### D. Vérification du parcours de démonstration (Sprint 3 / Final)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| DF7 | Démontrer les données du trigger et d'une REAction réutilisées dans des nœuds suivants, puis documenter le contrat final et ses limites | 2 | Ana, avec Eric | 3 / Final | DF2 à DF6, #34, #36 | Le workflow « Review demandée » ou un scénario équivalent référence une clé produite par une réaction antérieure ; les données et erreurs observées concordent avec le catalogue et la documentation |

**Total proposé : 17 points.** DF1–DF3 couvrent le contrat et la validation à l'enregistrement; DF4–DF6 couvrent la résolution sûre, les valeurs manquantes et leurs tests; DF7 vérifie un parcours réel. La vérification des key paths complète ME4 et les résultats d'étape complètent ME7, sans réimplémenter leurs responsabilités générales.

## 4. Risques et limites

| Risque | Atténuation |
|---|---|
| Le catalogue des Actions/REActions diverge du code des connecteurs | Utiliser le catalogue déclaré par le serveur comme source unique et le vérifier dans les tests de #34 |
| La substitution devient un langage d'expression exécutable | Garder une grammaire fermée de références de données et tester que tout contenu ressemblant à du code reste inerte |
| Une valeur est substituée partiellement avant l'échec | Résoudre et valider toutes les références d'un paramètre avant de l'envoyer au connecteur |
| La déduplication ou la reprise des événements est confondue avec le flux de données | Laisser la détection aux hooks (#35) et la sémantique générale d'exécution au moteur (#36) ; le présent plan ne traite que les valeurs entre nœuds |
