# Plan des tâches : construction et lancement (Docker Compose)

## 1. Périmètre

Ce plan couvre la construction et le lancement reproductibles de la stack avec Docker Compose, l'accès local au serveur et au client web, ainsi que la production d'une application Android installable.

La dépendance déclarée par l'issue [#42](https://github.com/eric-faure-dunand/AREA/issues/42), l'issue #2, est fermée. L'issue #42 précise que le nombre et la décomposition interne des conteneurs sont laissés au groupe : aucune organisation existante n'est donc imposée par ce plan.

Les candidats web et serveur sont documentés dans [FRONTEND.md](../../selection/technologies/FRONTEND.md) et [BACKEND_CANDIDATES.md](../../Backend/BACKEND_CANDIDATES.md), mais les choix doivent être confirmés après les comparaisons et preuves prévues : l'issue #9 est ouverte et le POC serveur de l'issue #15 est encore à faire. Le choix de la chaîne de construction et des services Compose sera consigné dans un ADR, à partir des stacks réellement retenues.

Les autres périmètres sont suivis séparément :

| Sujet | Où c'est traité |
|---|---|
| Commandes, endpoints et emplacement de l'APK dans le README | RM-3 à RM-6 de [README.md](../../../README.md) |
| Lancement automatisé sur chaque contribution et vérifications CI | Issue [#49](https://github.com/eric-faure-dunand/AREA/issues/49), [CI.md](../../quality/CI.md) |
| Configuration et cycle de vie du worker de hooks | [HOOKS_TASKS.md](../../Orga/HOOKS_TASKS.md) |
| Écrans, adresse du serveur et expérience Android | [MOBILE_CLIENT_TASKS.md](MOBILE_CLIENT_TASKS.md) |

## 2. Décisions à prendre

Les critères de choix de la topologie Compose doivent être validés en équipe après la sélection des stacks :

- quels composants doivent être des services ou étapes de build distincts, notamment le serveur, le worker, la persistance, le client web et le build Android ;
- quelles images et commandes sont partagées ou séparées ;
- quels ports sont accessibles depuis l'hôte, et comment l'application mobile installée joint le serveur ;
- quels volumes conservent les données et exportent l'APK ;
- quelles dépendances de santé et conditions de démarrage sont nécessaires.

Les propositions dans [PropositionArchi_Eric.md](../../architecture/proposals/PropositionArchi_Eric.md) et [PropositionArchi_Soha.md](../../architecture/proposals/PropositionArchi_Soha.md) montrent des topologies possibles, mais restent des propositions individuelles. Le sujet ne requiert pas leur nombre précis de conteneurs.

## 3. Tâches

Estimations en story points (Fibonacci), proposées pour le planning. Responsables et sprints sont à confirmer selon les choix technologiques et la capacité réelle de l'équipe.

### A. Cadrage (Sprint 0)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| D1 | Comparer les topologies Compose possibles pour les stacks retenues, les besoins de persistance et la chaîne locale de build Android ; consigner la décomposition choisie et ses compromis dans un ADR | 2 | Eric et Hilal, validation de l'équipe | 0 | #9, #15, choix de persistance | L'équipe valide une topologie adaptée au serveur, au web, au worker et au build APK ; l'ADR indique les ports, volumes, réseaux, commandes de démarrage et raisons du choix sans présumer d'un nombre de conteneurs |

### B. Base de lancement (Sprints 1 et 2)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| D2 | Ajouter le socle Compose et ses configurations d'environnement d'exemple : réseaux, ports explicitement publiés, volumes requis et dépendances de démarrage selon l'ADR | 3 | Eric et Ana | 1 | D1, dépôts serveur et web initialisés | Depuis une configuration de développement sans secrets commités, Compose construit ou récupère les images nécessaires et démarre les services retenus ; les services internes non destinés à l'hôte ne publient pas de port |
| D3 | Intégrer le serveur et ses dépendances d'exécution dans la stack ; prévoir le démarrage ou l'attente de la persistance selon l'architecture retenue | 3 | Eric | 2 | D1, D2, persistance | Après démarrage, le serveur répond sur une adresse locale documentable, sa description OpenAPI est accessible, et un redémarrage ne perd pas les données qui doivent être conservées |
| D4 | Construire et servir le client web dans la stack avec une configuration d'URL d'API compatible avec l'accès local | 2 | Florent | 2 | D2, choix web (#9), contrat API du serveur | Le client web est accessible depuis le navigateur sur l'hôte et peut appeler le serveur démarré par la stack, sans URL de développement codée en dur qui ne fonctionnerait pas dans le conteneur |

### C. Application Android et intégration (Sprint 3 / MVP)

| ID | Tâche | Pts | Responsable proposé | Sprint | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| D5 | Mettre en place la construction locale de l'application Android dans la chaîne retenue et exporter l'APK dans un emplacement persistant et prévisible | 5 | Hilal | 3 | D1, D2, choix mobile de #9 | Une construction reproductible produit un APK installable sans service de build cloud ; le fichier survit à la fin du conteneur de build et l'application permet de configurer l'adresse du serveur |
| D6 | Vérifier l'intégration depuis un environnement propre : démarrer la stack, ouvrir le serveur et le web depuis l'hôte, récupérer et installer l'APK, puis vérifier sa connexion au serveur | 3 | Hilal, Eric et Florent | 3 | D3 à D5, RM-3 à RM-6 de [README.md](../../../README.md) | Un membre qui n'a pas construit les images suit les instructions vérifiées et obtient les trois livrables accessibles ou installables ; le test note l'environnement et les écarts. L'automatisation de ce contrôle reste dans #49 |

**Total proposé : 18 points.** D1 fixe la topologie à partir des stacks réellement retenues ; D2–D5 produisent les capacités de construction et de lancement ; D6 vérifie le parcours complet. Les commandes et chemins définitifs sont documentés dans le README par l'issue #45, et l'exécution automatique en CI est gérée par #49.

## 4. Risques et limites

| Risque | Atténuation |
|---|---|
| La topologie est figée avant la sélection réelle des stacks | Garder D1 en cadrage et démarrer son implémentation seulement après #9, #15 et le choix de persistance |
| Un APK ne peut pas joindre `localhost` de la même façon selon qu'il tourne sur un émulateur ou un appareil physique | Définir et tester les adresses de serveur pour les environnements de démonstration ; ne pas embarquer une URL fixe |
| La chaîne Android est lourde ou incompatible avec l'environnement de construction retenu | Valider tôt sa faisabilité locale en D1/POC ; conserver une sortie APK explicite et réutilisable |
| Les commandes documentées divergent de la stack réelle | Mettre à jour et vérifier RM-3 à RM-6 dans le README après l'intégration, sans dupliquer leur rédaction ici |
