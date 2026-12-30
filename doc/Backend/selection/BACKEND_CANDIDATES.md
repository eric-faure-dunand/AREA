# Back-end : technologies candidates et grille de critères

## 1. Objectif

Une liste de technologies candidates et une grille de critères (sécurité incluse), prêtes pour le PoC.

## 2. Contraintes du sujet pour le serveur d'application

| Contrainte | Conséquence sur le choix |
|---|---|
| Porte **toute la logique métier et les règles** | Le serveur doit pouvoir porter un moteur, des validations et des connecteurs, sans dépendre des clients |
| Sert une **description OpenAPI** de son API HTTP, avec une **interface navigable** | Génération de la description depuis le code (ou validation du code contre la description) et interface intégrée |
| L'OpenAPI couvre **tous les endpoints** appelés par les clients, **réponses d'erreur comprises** | Les erreurs doivent pouvoir être déclarées dans la description au même titre que les succès |
| **Un test échoue** si l'implémentation et la description divergent | Outil de test de conformité utilisable en CI |
| Création et **confirmation de compte**, auth locale (identifiant + mot de passe) et auth **OIDC** | Hachage de mot de passe moderne, jetons de confirmation à usage unique, bibliothèque OIDC |
| Mécanisme d'autorisation de chaque service (souvent **OAuth 2.0**) et **stockage des credentials délégués** nécessaires aux hooks | Client OAuth 2.0 (code d'autorisation, rafraîchissement), chiffrement authentifié des jetons stockés |
| **Hooks** qui détectent les Actions et lancent les workflows **sans client ouvert** | Processus séparé (worker) qui partage le code métier, lancé comme un service Docker Compose. **Révisé le 30/12/2026** : planificateur dans le processus du serveur au MVP (critère C5) |
| Ne pas traiter indéfiniment **la même occurrence** comme un nouvel événement | Curseurs et déduplication persistés |
| **Moteur de workflow** qui parcourt les nœuds dans l'ordre une fois l'Action détectée | Logique pure, indépendante du framework ; appels asynchrones vers les services tiers |
| **Validation à l'enregistrement** : structure, et refus des key paths hors des clés déclarées | Validation par schémas (structures imbriquées, types de nœuds) **et** validation personnalisée des références |
| La substitution **remplace uniquement des données** et **n'évalue jamais** du code fourni par l'utilisateur | Aucun `eval`, aucun moteur de gabarits qui exécute des expressions dans le chemin de substitution |
| Un **endpoint lisible par machine** décrit les Services, Actions et REActions (identifiants, descriptions, paramètres) | Catalogue déclaré dans le code et sérialisé, sans liste codée en dur |
| Se construit et se lance via **Docker Compose** | Image officielle du langage, build reproductible |
| **Frameworks full-stack fortement déconseillés** | Candidats évalués en **API seule** (aucun rendu de vues côté serveur) |
| **Attendu final** : logique métier **isolée derrière des abstractions** | Séparation possible entre domaine, HTTP et persistance ; interfaces ou injection de dépendances |

## 3. Technologies candidates

| Candidat | Famille | Raison de sa présence |
|---|---|---|
| **Node.js + TypeScript + Fastify** | Framework HTTP léger | Validation par schémas au cœur du framework ; génération OpenAPI (`@fastify/swagger`) ; injection de requêtes pour tester sans ouvrir de port |
| **Node.js + TypeScript + NestJS** | Framework structuré (modules, injection de dépendances) | Architecture imposée qui sépare la logique métier ; module OpenAPI (`@nestjs/swagger`) ; peut tourner au-dessus de Fastify ou d'Express |
| **Python + FastAPI** | Framework API asynchrone | Description OpenAPI et interface `/docs` générées depuis les modèles Pydantic |

## 4. Grille de critères

### 4.1 Critères fonctionnels

| ID | Critère | Ce qui est évalué |
|---|---|---|
| C1 | API seule et Docker Compose | Fonctionne sans framework full-stack ; construit et lancé via Docker Compose depuis une image officielle |
| C2 | Contrat OpenAPI | Description et interface navigable générées depuis le code ; réponses d'erreur déclarables ; effort pour garder description et code alignés |
| C3 | Test de conformité | Un test automatisé échoue quand l'implémentation et la description divergent |
| C4 | Isolation de la logique métier | Logique métier dans un module indépendant du framework, testable sans serveur HTTP ; abstractions (interfaces, injection de dépendances) |
| C5 | Worker de hooks | Un processus séparé peut réutiliser le code métier et tourner comme second service Compose. **Révisé le 30/12/2026** : au MVP, les hooks tournent dans le processus du serveur ([ARCHITECTURE.md §5](../../architecture/ARCHITECTURE.md#5-décision--pas-de-worker-séparé-au-mvp)) ; le critère est gardé pour un découpage ultérieur |
| C6 | Validation des workflows | Schémas imbriqués, types de nœuds distincts, validation personnalisée des key paths, erreurs structurées |
| C7 | Asynchrone et appels aux services tiers | E/S asynchrones, timeouts et annulation, client HTTP, SDK disponibles pour les services |
| C8 | Testabilité | Tests unitaires et fonctionnels, requêtes de test sans ouvrir de port, exécution en CI |
| C9 | Courbe d'apprentissage et compétences de l'équipe | Temps pour prendre en main, expérience existante, partage du langage avec les clients |
| C10 | Maturité, communauté, pérennité | Version stable, documentation, activité du projet |
| C11 | Performance et ressources | Temps de démarrage, mémoire, taille de l'image |

### 4.2 Critères de sécurité

| ID | Critère | Ce qui est évalué |
|---|---|---|
| S1 | Auth locale | Hachage de mot de passe moderne (Argon2id ou bcrypt) via une bibliothèque maintenue ; aucun mot de passe en clair |
| S2 | Confirmation de compte | Jetons de confirmation à usage unique et à durée limitée |
| S3 | OIDC et OAuth 2.0 | Bibliothèques maintenues : code d'autorisation avec PKCE, validation de l'ID token, rafraîchissement des jetons |
| S4 | Stockage des credentials délégués | Chiffrement authentifié (AES-GCM ou équivalent) disponible ; altération détectée ; clé hors du dépôt |
| S5 | Validation des entrées et substitution sûre | Validation de toutes les entrées ; substitution des données sans évaluation de code ; risques propres au langage (pollution de prototype en JavaScript, désérialisation) |
| S6 | Secrets hors du code | Configuration par variables d'environnement ; aucun secret dans le code ni dans l'image |
| S7 | Dépendances et correctifs | Fichier de verrouillage, outil d'audit, historique des vulnérabilités, cadence des correctifs, nombre de dépendances transitives |
| S8 | Protections HTTP | En-têtes de sécurité, CORS, limitation de débit, taille maximale des requêtes, erreurs sans fuite de détails internes |
