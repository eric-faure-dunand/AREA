# Plan des tâches : documentation technique

## 1. Documents cibles dans [doc/](doc/)

### 1.1 Arborescence existante et documents à créer

```
doc/
├── archi/
│   ├── PropositionArchi_Hilal.md      (existant : proposition d'architecture)
│   ├── PropositionArchi_Soha.md       (existant : proposition d'architecture)
│   ├── ARCHITECTURE.md                (à créer : architecture cœur retenue, TD-2)
│   ├── WORKFLOW_MODEL.md              (à créer : modèle de workflow et sémantique d'échec, TD-3, TD-4)
│   ├── DATA_FLOW.md                   (à créer : données entre nœuds, TD-5)
│   ├── HOOKS.md                       (à créer : détection des événements, TD-6)
│   ├── PERSISTENCE_MODEL.md           (à créer : modèle de persistance, TD-7)
│   ├── AUTH.md                        (à créer : identités et credentials délégués, TD-8, TD-9)
│   ├── SERVICE_DISCOVERY.md           (à créer : schéma de l'endpoint de découverte, TD-10)
│   ├── WEB_CLIENT.md                  (à créer : décisions du client web, TD-11)
│   ├── DEPLOYMENT.md                  (à créer : décomposition des conteneurs, TD-12)
│   └── decisions/                     (à créer : ADR, AD-1 à AD-7 de FEATURE_TASK.md)
├── CI & workflows/
│   ├── CI.md                          (existant)
│   └── Workflows.md                   (existant)
├── Orga/
│   ├── ACCESSIBILITY_AUDIT_TASK.md    (existant)
│   ├── ACCESSIBILITY_I18N_TASKS.md    (existant)
│   ├── MOBILE_CLIENT_TASKS.md         (existant)
│   ├── OWNERSHIP.md                   (existant)
│   └── tools.md                       (existant)
├── ChoixEtJustificationMethode.md     (existant)
├── FEATURECATALOGUE.md                (existant : lecture du catalogue)
├── FEATURE_SELECTION.md               (existant : sélection)
├── FEATURE_TASK.md                    (existant : tâches des features)
├── FEATURE_CRITERIA.md                (à créer : où observer chaque critère, X-1)
├── FRONTEND_CANDIDATES.md             (existant)
├── PERSISTENCE_CANDIDATES.md          (existant)
├── HOWTOCONTRIBUTE.md                 (existant)
└── TECH_DOC.md                        (ce document)
```

Convention de nommage : les nouveaux fichiers suivent celle de la racine de [doc/](doc/) (majuscules, séparées par des underscores) et sont rangés dans [doc/archi/](doc/archi) quand ils décrivent l'architecture.

### 1.2 Correspondance avec les besoins du sujet

| Besoin du sujet | Document cible | Tâche(s) |
|---|---|---|
| Architecture cœur (au MVP) | [ARCHITECTURE.md](doc/archi/ARCHITECTURE.md) | TD-2 |
| Modèle de workflow et **sémantique d'échec** | [WORKFLOW_MODEL.md](doc/archi/WORKFLOW_MODEL.md) | TD-3, TD-4 |
| Données entre nœuds | [DATA_FLOW.md](doc/archi/DATA_FLOW.md) | TD-5 |
| Hooks : identification, planification, persistance des événements | [HOOKS.md](doc/archi/HOOKS.md) | TD-6 |
| **Modèle de persistance et structures de données importantes** | [PERSISTENCE_MODEL.md](doc/archi/PERSISTENCE_MODEL.md) | TD-7 |
| **Identités externes ↔ utilisateurs locaux** et **cycle de vie des credentials délégués** | [AUTH.md](doc/archi/AUTH.md) | TD-8, TD-9 |
| **Schéma de l'endpoint de découverte des services** | [SERVICE_DISCOVERY.md](doc/archi/SERVICE_DISCOVERY.md) | TD-10 |
| Décisions du client web | [WEB_CLIENT.md](doc/archi/WEB_CLIENT.md) | TD-11 |
| Décomposition des conteneurs (Docker Compose) | [DEPLOYMENT.md](doc/archi/DEPLOYMENT.md) | TD-12 |
| Features sélectionnées et **où observer chaque critère** | [FEATURE_CRITERIA.md](doc/FEATURE_CRITERIA.md) | X-1 et tâches par feature de [FEATURE_TASK.md](FEATURE_TASK.md) |
| Décisions d'architecture : alternatives, conséquences, révisions | [decisions/](doc/archi/decisions/) | AD-1 à AD-7 ([FEATURE_TASK.md](FEATURE_TASK.md)), TD-14 |

### 1.3 Documents existants à exploiter

| Document existant | Usage |
|---|---|
| [PropositionArchi_Hilal.md](archi/PropositionArchi_Hilal.md) [PropositionArchi_Soha.md](archi/PropositionArchi_Soha.md) [PropositionArchi_Ana.md](archi/PropositionArchi_Ana.md) [PropositionArchi_Eric.md](archi/PropositionArchi_Eric.md) [PropositionArchi_Florent.md](archi/PropositionArchi_Florent.md) | **Cinq propositions concurrentes** : TD-2 doit en faire une architecture retenue. L'arbitrage fait l'objet d'un ADR (alternative rejetée pour ce projet, conséquences) |
| [PERSISTENCE_CANDIDATES.md](PERSISTENCE_CANDIDATES.md) | Alimente TD-7 et l'ADR de persistance (AD-3) |
| [FRONTEND_CANDIDATES.md](FRONTEND_CANDIDATES.md) | Alimente TD-11 et l'ADR des clients (AD-4) |
| [CI.md](CI&workflows/CI.md) et [Workflows.md](CI&workflows/Workflows.md) | À relier à TD-12 (déploiement) et à TD-3 pour éviter une confusion entre « workflows » CI et workflows du produit |
| [HOWTOCONTRIBUTE.md](HOWTOCONTRIBUTE.md) | À référencer depuis [ARCHITECTURE.md](archi/ARCHITECTURE.md) (extension des services, Actions, REActions, nœuds) |

> Le sujet demande que le dépôt contienne un [README.md](../README.md) et un [HOWTOCONTRIBUTE.md](HOWTOCONTRIBUTE.md) : si ce dernier reste dans [doc/](doc/), le [README.md](../README.md) à la racine doit y renvoyer.

## 2. Décisions laissées au groupe

Le sujet laisse plusieurs décisions au groupe : elles doivent être **documentées et appliquées de façon cohérente**. Les listes ci-dessous sont déduites du sujet ; elles sont à aligner avec le contenu exact des issues #35, #36, #37, #38 et #42.

| Issue | Sujet | Décisions à documenter (à aligner avec l'issue) | Document | Tâche |
|---|---|---|---|---|
| #35 | Hooks | Comment les événements sont **identifiés** ; comment ils sont **planifiés** (intervalle, polling ou webhooks) ; comment ils sont **persistés** (curseur, événements vus) ; comportement au redémarrage et en cas d'indisponibilité du service | [HOOKS.md](doc/archi/HOOKS.md) | TD-6 |
| #36 | Moteur de workflow et validation | **Branche vide** valide ou non ; identifiants des nœuds ; opérateurs de condition ; règles vérifiées à l'enregistrement et messages d'erreur ; absence de maximum structurel de réactions | [WORKFLOW_MODEL.md](doc/archi/WORKFLOW_MODEL.md) | TD-3 |
| #37 | Données entre nœuds | Syntaxe des key paths ; endroit où les clés d'un type de nœud sont déclarées ; **valeur manquante à l'exécution** (modèle déterministe) ; types de valeurs ; substitution sans évaluation de code | [DATA_FLOW.md](doc/archi/DATA_FLOW.md) | TD-5 |
| #38 | Client web | **Forme du builder**, justifiée ; organisation de l'internationalisation ; stratégie d'accessibilité ; répartition de la logique (aucune logique métier côté client) | [WEB_CLIENT.md](doc/archi/WEB_CLIENT.md) | TD-11 |
| #42 | Construction et lancement (Docker Compose) | **Décomposition des conteneurs** ; réseau, volumes, variables ; emplacement de l'APK produit ; commandes et résultats | [DEPLOYMENT.md](doc/archi/DEPLOYMENT.md) | TD-12 |

Chaque décision est consignée dans l'ADR concerné [decisions/](archi/decisions/) et résumée dans le document d'architecture correspondant.

## 3. Tâches

Estimations en story points (Fibonacci). Sprints : S1 à S3 = semaines 2 à 4 (MVP à la fin de S3) ; F = phase Final.

| ID | Tâche | Pts | Responsable | Sprint | Dépend de |
|---|---|---|---|---|---|
| TD-1 | Créer les squelettes des documents de [archi/](archi/) et un index dans [archi/](archi/), avec les règles de rédaction (chaque affirmation indique comment la vérifier) | 1 | Soha | S1 | — |
| TD-2 | **Architecture cœur (MVP)** dans [ARCHITECTURE.md](archi/ARCHITECTURE.md) : **synthèse des deux propositions** (Hilal, Soha), composants, conteneurs, flux d'une requête et d'une exécution, frontière client / serveur | 3 | Eric | S3 | AD-2, arbitrage entre les deux propositions (ADR), base : architecture du moteur et de Compose |
| TD-3 | **Modèle de workflow** dans [WORKFLOW_MODEL.md](doc/archi/WORKFLOW_MODEL.md) : types de nœuds, règles de validité à l'enregistrement, décisions du groupe (#36), exemple de définition stockée | 3 | Ana | S2 | AD-2, base : moteur et validation |
| TD-4 | **Sémantique d'échec** dans [WORKFLOW_MODEL.md](doc/archi/WORKFLOW_MODEL.md) : statuts d'un run et d'une étape, comportement par type d'échec, valeur manquante, jeton expiré, arrêt du worker, lien avec les reprises | 2 | Ana | S3 | TD-3, RT-1 |
| TD-5 | **Données entre nœuds** dans [DATA_FLOW.md](doc/archi/DATA_FLOW.md) : key paths, clés déclarées par type de nœud, rejet à l'enregistrement, valeurs manquantes, absence d'évaluation de code (#37) | 2 | Eric | S2 | AN-1, base : modèle de données entre nœuds |
| TD-6 | **Hooks** dans [HOOKS.md](doc/archi/HOOKS.md) : identification des événements, planification, persistance, déduplication, comportement au redémarrage (#35) | 2 | Ana | S2 | Base : hooks et worker |
| TD-7 | **Modèle de persistance** dans [PERSISTENCE_MODEL.md](doc/archi/PERSISTENCE_MODEL.md) : tables, structures importantes (définition de workflow, runs, étapes, événements vus), contraintes, justification du choix | 3 | Hilal | S2 | AD-3, [PERSISTENCE_CANDIDATES.md](PERSISTENCE_CANDIDATES.md) |
| TD-8 | **Identités externes et utilisateurs locaux** dans [AUTH.md](doc/archi/AUTH.md) : règles de liaison (unicité, compte existant, e-mail déjà utilisé), distinction OIDC et OAuth 2.0 | 2 | Florent | S3 | Base : authentification OIDC |
| TD-9 | **Cycle de vie des credentials délégués** dans [AUTH.md](doc/archi/AUTH.md) : obtention, stockage chiffré, rafraîchissement, révocation, suppression ; lien avec SEC-CRYPTO | 2 | Florent | S3 | SC-2, base : OAuth 2.0 |
| TD-10 | **Schéma de l'endpoint de découverte** dans [SERVICE_DISCOVERY.md](doc/archi/SERVICE_DISCOVERY.md) : champs, versionnement, exemple, cohérence avec ce que les deux clients offrent | 2 | Hilal | S3 | Base : catalogue des services |
| TD-11 | **Client web** dans [WEB_CLIENT.md](doc/archi/WEB_CLIENT.md) : forme du builder justifiée, internationalisation, accessibilité, répartition des responsabilités (#38) | 2 | Florent | S3 | AD-4, [FRONTEND_CANDIDATES.md](FRONTEND_CANDIDATES.md), base : builder web |
| TD-12 | **Décomposition des conteneurs** dans [DEPLOYMENT.md](doc/archi/DEPLOYMENT.md) : rôle de chaque conteneur, réseau, volumes, variables, emplacement de l'APK (#42) | 2 | Hilal | S2 | Base : Docker Compose |
| TD-14 | **Index des décisions et journal des révisions** dans [doc/archi/decisions/](archi/decisions/) : lien avec l'analyse écrite des changements du MVP | 1 | Soha | S3 | AD-5 |
| TD-15 | **Revue croisée au MVP** : cohérence entre la documentation, le code, l'OpenAPI et le README ; liste des écarts | 2 | Soha | S3 | TD-2 à TD-12 |
| TD-16 | **Mise à jour finale** de chaque document par son auteur (1 point par membre) | 5 | Chaque auteur (1 chacun) | F | Tous |
| TD-17 | **Revue finale et vérification des affirmations** : chaque affirmation est reproductible ou démontrable ; justification des choix d'architecture, de persistance et de structures de données | 3 | Soha | F | TD-16 |
| | **Total** | **37** | | | |

Les documents « features » et « décisions (ADR) » sont déjà planifiés dans [FEATURE_TASK.md](FEATURE_TASK.md) (X-1, AN-11, AE-7, RT-9, SC-10, SB-8, AD-1 à AD-7) : ils ne sont pas dupliqués ici.

### Charge par membre pour la documentation technique

| Membre | Tâches | Points |
|---|---|---|
| Eric | TD-2, TD-5, TD-16 (1) | 6 |
| Ana | TD-3, TD-4, TD-6, TD-16 (1) | 8 |
| Florent | TD-8, TD-9, TD-11, TD-16 (1) | 7 |
| Soha | TD-1, TD-14, TD-15, TD-16 (1), TD-17 | 8 |
| Hilal | TD-7, TD-10, TD-12, TD-16 (1) | 8 |
| **Total** | | **37** |

Avec les features et le README, la charge cumulée est de **34 à 36 points** d'effort par membre (Eric 34, Ana 34, Florent 35, Soha 36, Hilal 34). La base commune reste en dehors de ce calcul.

### Répartition par sprint

| Sprint | Points | Tâches |
|---|---|---|
| S1 | 1 | TD-1 |
| S2 | 12 | TD-3, TD-5, TD-6, TD-7, TD-12 |
| S3 (MVP) | 16 | TD-2, TD-4, TD-8, TD-9, TD-10, TD-11, TD-14, TD-15 |
| F | 8 | TD-16, TD-17 |

## 4. Objectif au MVP

Le sujet demande « une première documentation technique de l'architecture cœur » :

- **Livré au MVP** : TD-2 (architecture cœur), plus les documents rédigés en S2 et S3 (workflow, données entre nœuds, hooks, persistance, authentification, catalogue, conteneurs).
- **Version « première »** : chaque document peut rester concis, à condition que ses affirmations soient vraies pour le MVP déployé. Le détail et la justification complète viennent au Final.

## 5. Principes de rédaction

- **Une affirmation = une façon de la vérifier** (commande, test, fichier, capture) : l'évaluateur peut demander de la démontrer en direct.
- **Rédiger au moment de la décision** (S1 et S2 pour les modèles), pas après coup : les documents suivent les ADR.
- **Documentation et code évoluent ensemble** : mise à jour dans la même PR (Definition of Done).
- **Sources uniques** : la doc renvoie à l'OpenAPI et au catalogue des services plutôt que de les recopier.
- **Révisions visibles** : une décision remplacée reste dans l'historique, avec sa raison et son coût.

## 6. Risques

| Risque | Atténuation |
|---|---|
| **Deux propositions d'architecture concurrentes** (Hilal, Soha) | Décider en planning laquelle sert de base (ou comment les fusionner) et consigner le choix dans un ADR avant TD-2 ; sans cela TD-2 dépasse 3 points |
| **S3 est très chargé** : features (27), README (12), documentation (16) | Rédiger les modèles en S2 quand les décisions se prennent ; réduire TD-2 et TD-10 à l'essentiel au MVP ; recalibrer avec la vélocité de S1 |
| Documentation décorrélée du code | Mise à jour dans la même PR, revue croisée TD-15 |
| **Affirmations non démontrables** | TD-17 vérifie chaque affirmation ; répétitions des démonstrations (X-3) |
| Décisions des issues #35 à #42 non alignées avec ce plan | Relire ces issues et compléter la section 3 avant le Sprint 1 |
| Documentation concentrée sur Eric et Ana | Les documents d'authentification, de persistance et de conteneurs sont confiés aux membres client |
| Chemins cités dans d'autres documents du plan incohérents | Appliquer la correspondance de la section 5 |
