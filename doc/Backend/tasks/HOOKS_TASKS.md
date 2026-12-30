# Plan des tâches : hooks

## 1. Périmètre

Les hooks détectent les événements des Actions et lancent les workflows correspondants côté serveur, sans qu'un client web ou mobile soit ouvert. Le système doit reconnaître une occurrence déjà traitée et conserver assez d'état pour continuer après le redémarrage du worker.

Ce document couvre le socle générique des hooks et son intégration au moteur. Les tâches propres aux connecteurs sont suivies dans l'issue [#34](https://github.com/eric-faure-dunand/AREA/issues/34) ; les autorisations OAuth2 et les credentials délégués dans l'issue [#33](https://github.com/eric-faure-dunand/AREA/issues/33). Les Actions disponibles sont définies dans [ACTIONS_REACTIONS.md](../ACTIONS_REACTIONS.md) et les règles d'exécution des workflows dans [WORKFLOWS.md](../WORKFLOWS.md).

La dépendance déclarée par l'issue [#35](https://github.com/eric-faure-dunand/AREA/issues/35), l'issue #4, est satisfaite par la PR #74, mergée dans `dev`.

## 2. Décision d'architecture à prendre

Les propositions existantes ne sont pas encore une décision d'équipe :

| Proposition | Source | État |
|---|---|---|
| Worker Node séparé avec pg-boss et planification dans PostgreSQL | [PropositionArchi_Eric.md](../archi/PropositionArchi_Eric.md) | À évaluer |
| Worker Python séparé, planificateur et polling avec curseur persisté | [PropositionArchi_Soha.md](../archi/PropositionArchi_Soha.md) | À évaluer |
| Réception par polling ou webhooks du fournisseur | [PropositionArchi_Soha.md](../archi/PropositionArchi_Soha.md) | À décider selon les capacités des connecteurs |

Le choix devra préciser le mode d'exécution et de planification, l'identité stable d'une occurrence, le stockage du curseur et des événements vus, ainsi que le comportement en cas de panne ou de redémarrage. La contrainte d'unicité `(hook_id, event_id)` et le curseur persistant sont des pistes déjà documentées, pas encore un contrat à imposer. Voir aussi les critères de persistance de [PERSISTENCE_CANDIDATES.md](../PERSISTENCE_CANDIDATES.md).

La déduplication d'une occurrence évite de lancer plusieurs exécutions initiales pour le même événement ; elle ne garantit pas à elle seule qu'une REAction à effet de bord ne sera jamais répétée après une panne. Les reprises et l'idempotence des étapes relèvent de la feature ENG-RETRY.

## 3. Tâches

Estimations en story points (Fibonacci), à recalibrer en sprint planning. Les responsables et les sprints sont proposés ; l'équipe les valide avec le calendrier réel.

### A. Cadrage (Sprint 0)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| H1 | Comparer les propositions de worker, les options de polling/webhooks et les stratégies d'identification, planification et persistance des événements ; réaliser un POC ciblé et consigner le choix dans un ADR | 2 | Eric et Ana | 0 | #4, choix de persistance | L'équipe valide un ADR appuyé par un POC ; il décrit l'identité d'une occurrence, la déduplication, la reprise après redémarrage et les limites, sans promettre une exécution exactement une fois des REActions |

### B. Socle serveur (Sprints 1 et 2)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| H2 | **Révisé le 30/12/2026** : démarrer le planificateur des hooks dans le processus du serveur, avec lui, et l'arrêter avec lui ([ARCHITECTURE.md §5](../../architecture/ARCHITECTURE.md#5-décision--pas-de-worker-séparé-au-mvp), [ADR-008](../../architecture/decisions/ADR-008-workflow-engine.md)). Ancien énoncé : « Ajouter le processus worker au lancement de l'environnement serveur ; le séparer du cycle de vie des clients et de l'API » | 3 | Ana | 1 | H1, socle serveur et Docker Compose | Le planificateur démarre et s'arrête avec le serveur, tourne sans client ouvert et reprend après un redémarrage sans traiter deux fois une occurrence. Ancien critère : « Le worker démarre avec l'environnement documenté, détecte son arrêt et peut redémarrer sans client ouvert » |
| H3 | Définir et migrer la persistance de l'état des hooks : état de planification, curseur si requis, événements reçus et clé de déduplication | 3 | Ana | 1 | H1, choix de persistance | L'état survit au redémarrage ; deux livraisons concurrentes de la même occurrence ne peuvent pas être enregistrées comme deux nouveaux événements |
| H4 | Implémenter le planificateur et l'adaptateur générique de détection selon l'ADR ; ne traiter que les workflows activés et utiliser les connecteurs définis par #34 | 5 | Eric | 2 | H2, H3, #34 | Un hook actif est vérifié selon la planification retenue ; un hook désactivé ne déclenche aucun nouveau run ; les erreurs du fournisseur sont visibles et n'arrêtent pas les autres hooks |
| H5 | Relier la réception durable d'un événement à la création d'une exécution de workflow, sans créer une seconde exécution initiale lorsque l'événement est répété | 3 | Ana | 2 | H3, H4, moteur et modèle de workflow | Une même occurrence livrée plusieurs fois ne crée qu'un run initial ; la progression de l'état ne fait pas perdre un événement déjà accepté |

### C. MVP (Sprint 3)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| H6 | Intégrer une Action NASA au worker et exécuter son workflow de bout en bout en l'absence de clients connectés | 3 | Eric et Ana | 3 | H4, H5, #5, connecteur NASA de #34, tâche C9 de #33 | Un événement NASA détecté lance le workflow du MVP décrit dans [WORKFLOWS.md](../WORKFLOWS.md) ; une nouvelle livraison de la même occurrence ne crée pas un second run |
| H7 | Tester les événements répétés et concurrents, le redémarrage du worker, une panne temporaire du fournisseur et la reprise de la planification | 3 | Ana, relecture Eric | 3 | H2 à H6 | Les tests automatisés prouvent l'absence de run initial en double, la conservation de l'état après redémarrage et l'isolation d'une erreur fournisseur |

### D. Finalisation

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| H8 | Brancher au cycle autonome les Actions retenues et les modes de réception pris en charge par chaque connecteur, sans dupliquer leur implémentation suivie dans #34 | 5 | Ana, avec Eric | Final | H4 à H7, #33, #34 | Chaque Action retenue et livrée par les connecteurs peut déclencher son workflow sans client ouvert ; les connecteurs OAuth utilisent les credentials délégués côté serveur |
| H9 | Documenter le fonctionnement réel des hooks, la décision ADR, les limites, le diagnostic et une procédure de démonstration reproductible | 2 | Ana, relecture Soha | Final | H1 à H8 | Un membre peut lancer et démontrer un hook sans consigne orale ; la documentation décrit les preuves de déduplication et de reprise après redémarrage |

**Total proposé : 29 points.** H1–H7 couvrent le socle générique et le MVP ; H8–H9 terminent les connecteurs retenus, la documentation et les preuves. Les intégrations OAuth dépendent de la livraison des tâches pertinentes de #33 ; les Actions et leurs capacités propres restent dans #34.

## 4. Risques et limites

| Risque | Atténuation |
|---|---|
| Les propositions d'architecture divergent sur le langage du worker et le rôle du broker | Prendre la décision en H1 après comparaison et POC ; ne pas coder sur la base d'une proposition individuelle |
| Un fournisseur ne propose ni webhook ni identifiant d'événement stable | Décider et documenter une stratégie par connecteur en H1/H4 ; ne pas annoncer une garantie de déduplication plus forte que celle démontrée |
| Le curseur avance avant que l'événement soit durablement accepté | Tester l'ordre des écritures et les interruptions ; ne valider le curseur qu'avec la stratégie retenue dans l'ADR |
| La déduplication des événements est confondue avec l'idempotence des REActions | Séparer le lancement initial du workflow des reprises d'étapes ; s'appuyer sur ENG-RETRY pour les effets de bord et expliciter les limites de chaque fournisseur |
