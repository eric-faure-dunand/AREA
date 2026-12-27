# Sélection des features additionnelles

## 1. Sélection retenue

| Domaine | Feature | Cat. |
|---|---|---|
| AI | **AI-NODE** : nœud IA autonome | 3 |
| AI | **AI-EVAL** : évaluation de modèle | 2 |
| ENG | **ENG-RETRY** : reprises et idempotence | 2 |
| ENG | **ENG-ADR** : décisions d'architecture | 1 |
| SEC | **SEC-CRYPTO** : chiffrement au repos | 2 |
| SYS | **SYS-BACKUP** : sauvegarde et restauration | 2 |
| | **Total D** | **12** | |

Vérification : D = 12 ≥ 2 × M = 10. Répartition des points : AI 5, ENG 3, SEC 2, SYS 2.

## 2. Raison d'apprentissage et besoin réel, par feature

> Les raisons ci-dessous sont rédigées à partir de ce que chaque feature enseigne. Chaque responsable doit les **adapter à ses faiblesses réelles** (le sujet recommande de choisir contre ses faiblesses plutôt que par confort), puis les valider en planning.

### AI-NODE · Nœud IA autonome (3)

- **Besoin réel** : utiliser un modèle de langage comme capacité de workflow sans lier tout le moteur à un fournisseur, et en maîtrisant le coût.
- **Raison d'apprentissage** : apprendre à concevoir une **abstraction** autour d'un service externe instable (implémentation réelle et implémentation déterministe interchangeables par configuration), à **borner un coût** (quota, timeout, taille) et à rendre un comportement non déterministe **reproductible**. C'est aussi un test grandeur nature du modèle de données entre nœuds : clés déclarées par instance, références refusées à l'enregistrement.
- **Critères à observer** : participation aux key paths ; abstraction avec implémentation réelle et déterministe ; exécution déterministe reproductible sans rien envoyer hors de la machine ; coût borné et démontré avec ce que voit l'utilisateur ; travail identique servi sans second appel ; dry run ; au moins deux cas d'usage avec formes d'entrée et de sortie déclarées ; clés publiées déclarées par instance.
- **Lien avec l'architecture** : module métier indépendant de FastAPI, interface commune des connecteurs, magasin de runs.
- **Risque principal** : la plus grosse feature de la sélection, et **AI-EVAL en dépend**.

### AI-EVAL · Évaluation de modèle (2)

- **Besoin réel** : mesurer objectivement le comportement du nœud IA au lieu de l'affirmer.
- **Raison d'apprentissage** : apprendre à **construire un jeu de données étiqueté**, choisir une **métrique adaptée** au cas d'usage et reconnaître ses limites (biais du jeu, taille réduite). Le groupe apprend à ne pas confondre un bon résultat sur 15 exemples avec une preuve de qualité.
- **Critères à observer** : jeu étiqueté commité d'au moins 15 exemples (comment et par qui) ; commande reproductible calculant la métrique ; mesure sur l'implémentation déterministe comme contrôle ; au moins deux mesures datées identifiant le modèle ; documentation reliant besoin, implémentation, métrique et limites.
- **Lien avec l'architecture** : repose sur l'abstraction d'AI-NODE (implémentation déterministe comme référence stable).
- **Risque principal** : le choix de la métrique et la qualité des étiquettes, plus que le code.

### ENG-RETRY · Reprises et idempotence (2)

- **Besoin réel** : récupérer d'une erreur transitoire sans répéter un effet de bord (par exemple un message envoyé quatre fois).
- **Raison d'apprentissage** : comprendre comment **reprises, persistance et idempotence dépendent les unes des autres** (le critère est explicitement attendu à la défense), concevoir un **dead letter store** rejouable et protéger une REAction à effet de bord contre les doublons.
- **Critères à observer** : nombre borné de reprises avec délais croissants, énoncés avant la panne provoquée ; aucune exigence de broker ; protection contre les doublons expliquée ; travail épuisé conservé dans un dead letter store ; rejeu réussi après suppression de la cause ; politique, tentatives et délais en configuration ; explication de l'interdépendance entre reprise, persistance et idempotence.
- **Lien avec l'architecture** : table `run_steps` (statut par étape), clé d'idempotence par étape, déduplication des événements déjà en base.
- **Risque principal** : l'idempotence dépend de ce que le service tiers autorise ; elle est donc à valider connecteur par connecteur.

### ENG-ADR · Décisions d'architecture (1)

- **Besoin réel** : laisser les raisons des choix d'architecture importants, sans roman.
- **Raison d'apprentissage** : apprendre à **argumenter un choix** (besoin, vraies alternatives, conséquences acceptées) et à le **réviser sans honte** quand une preuve l'invalide. Cela prépare directement la défense individuelle attendue au Final, et chaque membre doit pouvoir décrire le produit sous une option rejetée.
- **Critères à observer** : au moins 3 ADR significatifs dont un sur le moteur de workflow, chacun disant pourquoi il mérite un enregistrement ; contexte, alternatives réelles, décision et conséquences ; alternatives rejetées pour ce projet ; ADR datés, avec statut, les remplacés pointant vers leur remplaçant ; chaque membre sait expliquer une option rejetée choisie par l'évaluateur.
- **Lien avec l'architecture** : processus déjà décrit dans `PROJECT_MANAGEMENT.md` (section 2), à compléter par une rubrique « pourquoi cet ADR » et une rubrique « contexte ».
- **Risque principal** : le dernier critère exige que **tous** les membres connaissent les alternatives, pas seulement l'auteur.

### SEC-CRYPTO · Chiffrement au repos (2)

- **Besoin réel** : en supposant qu'un attaquant obtienne la base, limiter ce que le dump révèle.
- **Raison d'apprentissage** : apprendre à **protéger des jetons délégués** avec un chiffrement authentifié, à gérer **l'emplacement et la rotation d'une clé** et à **prouver une protection** (attaque reproduite, observation, limites) plutôt que la décrire. Elle donne aussi un cadre concret pour le cycle de vie des credentials OAuth 2.0 exigé par le sujet.
- **Critères à observer** : dump avant chiffrement et données sensibles identifiées ; jetons chiffrés avec un chiffrement authentifié (l'évaluateur lit du chiffré en base) ; clé hors du code, du dépôt et de la base, approvisionnement documenté ; aucun jeton dans les logs d'un run complet ; rotation documentée, y compris le sort des anciennes données ; jeton altéré d'un octet détecté et refusé.
- **Note de preuve obligatoire** (modèle « Security Evidence ») : scénario d'attaque, reproduction, observation, protection et emplacement, résultat protégé, limites.
- **Lien avec l'architecture** : table `service_connections`, couche d'accès aux jetons.
- **Risque principal** : la rotation de clé et la gestion de la clé sont plus délicates que le chiffrement lui-même.

### SYS-BACKUP · Sauvegarde et restauration (2)

- **Besoin réel** : ne pas annoncer des sauvegardes, mais en restaurer une.
- **Raison d'apprentissage** : apprendre l'**exploitation de la base en conteneur** (planification, stockage hors du conteneur, restauration scriptée) et à **raisonner sur le pire cas de perte de données** à partir d'un planning. Le groupe apprend qu'une sauvegarde non testée n'existe pas.
- **Critères à observer** : sauvegardes horodatées planifiées, stockées hors du conteneur de base ; une commande unique restaure ; l'évaluateur détruit des données et voit une restauration réussie ; perte maximale énoncée et cohérente avec le planning ; jetons tiers chiffrés dans les sauvegardes, ou protection documentée.
- **Lien avec l'architecture** : conteneur de sauvegarde dans Docker Compose ; **synergie directe avec SEC-CRYPTO** (les jetons restent chiffrés dans la sauvegarde, ce qui couvre le dernier critère).
- **Risque principal** : la démonstration en direct (destruction puis restauration) doit être répétée.

## 3. Pourquoi cette combinaison

| Argument | Détail |
|---|---|
| **Quatre domaines couverts** | AI (5), ENG (3), SEC (2), SYS (2) : conforme au conseil du sujet |
| **Synergie SEC-CRYPTO ↔ SYS-BACKUP** | Des jetons chiffrés en base restent chiffrés dans la sauvegarde |
| **Synergie AI-NODE ↔ ENG-RETRY** | L'idempotence évite un second appel sortant coûteux vers le modèle |
| **Synergie AI-NODE ↔ AI-EVAL** | L'implémentation déterministe sert de contrôle stable |
| **Le cœur du produit est renforcé** | Reprises, persistance des runs, abstraction des connecteurs |
| **Charge répartie** | 3, 3, 2, 2, 2 points par membre (section 6) |

### Features écartées, pour ce projet

| Feature | Raison de l'exclusion |
|---|---|
| SYS-OBS (3) | Trop lourde en plus du couple AI-NODE / AI-EVAL ; les runs et étapes sont déjà enregistrés pour ENG-RETRY, ce qui permettra de la reconsidérer au Milestone 2 |
| ENG-ASYNC (3) | Demande un broker et des tests d'arrêt et de redémarrage de worker ; ENG-RETRY couvre déjà la résilience sans broker |
| SYS-K8S (3) | Coût d'infrastructure élevé pour un apprentissage hors du cœur du produit |
| SEC-THREAT (3) | S'appuie sur de la détection et des enregistrements d'exécution qui ne sont pas dans la sélection |
| ENG-TEMPLATES (3) | Format versionné et validation stricte : lourd pour un bénéfice modeste dans cette combinaison |
| AI-GUARD, AI-MULTIMODAL, AI-REVIEW, AI-PROMPT | Chacune demanderait un travail propre en plus de AI-NODE et AI-EVAL ; à reconsidérer seulement en cas de marge |

## 4. Risques et plan de secours

| Risque | Conséquence | Atténuation |
|---|---|---|
| **AI-NODE plus difficile que prévu** | AI-EVAL tombe avec elle : **−5 points**, total 7 < 10 | Évaluation de la difficulté **avant le MVP** ; prévenir le local manager dès qu'un écart apparaît ; plan B ci-dessous |
| Une feature de 2 points inachevée | Total 10, seuil encore atteint | Marge de 2 points volontairement conservée |
| Démonstrations en direct fragiles (restauration, panne provoquée) | Critère non observable donc points perdus | Répétitions et vidéo de secours pour les tiers peu fiables |
| Charge déséquilibrée | Risque pour les personnes et le projet | Répartition par membre (section 6), revue en rétrospective |

### Plan B (révision autorisée une seule fois, au Milestone 2)

Si AI-NODE est jugée trop difficile après le premier cycle : remplacer le couple AI-NODE + AI-EVAL (5 points) par **ENG-EXT (2) + un 3 points** ou **SYS-HEALTH (1) + SYS-SECRETS (1) + SEC-DEPS (1) + une feature de 2**, selon le temps restant. La décision et ses raisons sont consignées dans un ADR et dans l'analyse des changements du MVP.

## 5. Répartition proposée et question architecturale par membre

| Membre | Feature(s) | Points | Question architecturale candidate |
|---|---|---|---|
| Eric | AI-NODE | 3 | Comment isoler le fournisseur de modèle derrière une abstraction sans casser les key paths ? |
| Soha | AI-EVAL + ENG-ADR | 3 | Quelle métrique et quel jeu de données prouvent un comportement, et comment garder une trace des décisions ? |
| Ana | ENG-RETRY | 2 | Comment garantir qu'une REAction n'est jamais exécutée deux fois lors d'une reprise ? |
| Florent | SEC-CRYPTO | 2 | Où vit la clé et que se passe-t-il pendant une rotation ? |
| Hilal | SYS-BACKUP | 2 | Quel pire cas de perte de données accepte-t-on, et comment le prouver ? |

Chaque membre conserve aussi sa part de la base commune (serveur, web, mobile). Le sujet demande qu'au moins une question significative soit identifiée par chaque membre au Plan ; ces pistes sont à reformuler par leurs responsables.

## 6. Objectif au MVP (Milestone 2)

Le sujet demande un progrès observable sur au moins **un tiers des points**, soit **4 points sur 12**, réparti sur plusieurs features.

La décision est détaillée dans [MVP_FEATURES.md](MVP_FEATURES.md) (#142) :

| Feature | Au MVP | Points comptés |
|---|---|---|
| ENG-ADR | **Engagée** : 3 ADR commités dont le moteur de workflow, avec contexte, alternatives et conséquences (c1 à c3) | 1 |
| SYS-BACKUP | **Engagée** : restauration en une commande, démontrée après destruction de données (c2, c3) | 2 |
| AI-NODE | **Engagée** : nœud IA dans un workflow, exécutions déterministes reproductibles, clés déclarées (c1, c3, c8) | 3 |
| SEC-CRYPTO | Progrès sans engagement (inventaire, conception) ; **feature de secours** si AI-NODE est en retard | — |
| ENG-RETRY | Progrès sans engagement (modèle de reprise, premières reprises) | — |
| AI-EVAL | Progrès sans engagement (cas d'usage et métrique) ; exige AI-NODE | — |

Cible : **6 points** engagés sur 3 features, pour 4 requis. Si AI-NODE est en retard à la revue de fin de Sprint 2, SEC-CRYPTO prend sa place (5 points) ; si ce secours ne tient pas, le local manager est prévenu.

## 7. Règles de gestion de la sélection

- La sélection est **décidée et justifiée maintenant**, **modifiable une seule fois au Milestone 2**, puis **figée et évaluée au Milestone 3**.
- Une feature n'est livrée que si **tous ses critères d'acceptation** sont observables. Une feature inachevée ne rapporte pas ses points, mais nourrit le post-mortem et la défense.
- Si une feature se révèle nettement plus difficile que prévu, **prévenir le local manager au plus vite**, tant que la sélection peut encore changer, et le consigner dans le post-mortem.
- Chaque critère d'acceptation est relié à une tâche du backlog (label `feature:<ID>`) et à l'endroit où il peut être observé (document `docs/features.md`).

## 8. Décision : garder la sélection

**Décision ([#148](https://github.com/eric-faure-dunand/AREA/issues/148)) : la sélection est gardée telle quelle.** Les 6 features, leurs 12 points et leurs responsables ne changent pas.

### 8.1 Sur quoi repose la décision

| Élément | Source |
|---|---|
| AI-NODE est **plus difficile que prévu** : le moteur de workflow dont elle dépend n'est pas livré ([#119](https://github.com/eric-faure-dunand/AREA/issues/119), [#120](https://github.com/eric-faure-dunand/AREA/issues/120), [#128](https://github.com/eric-faure-dunand/AREA/issues/128)) ; les autres features sont conformes ou pas encore mesurables | [MVP_FEATURES.md §7](MVP_FEATURES.md#7-difficulté-constatée) ([#146](https://github.com/eric-faure-dunand/AREA/issues/146)) |
| Le local manager, prévenu le 16/12/2026, conseille de **garder la sélection** et de la redécider si le retard persiste | [MVP_FEATURES.md §8](MVP_FEATURES.md#8-information-du-local-manager) ([#147](https://github.com/eric-faure-dunand/AREA/issues/147)) |
| La sélection ne se révise qu'**une seule fois**, au Milestone 2 | Section 7 |

### 8.2 Pourquoi la garder

| Option | Pour | Contre | Retenue |
|---|---|---|---|
| **Garder la sélection** | La difficulté d'AI-NODE vient surtout d'un **prérequis en retard** (le moteur), pas de la feature elle-même ; une fois le moteur livré, elle redevient réalisable. Le seul droit de révision reste disponible | AI-NODE et AI-EVAL restent liées : un échec d'AI-NODE coûte 5 points | **Oui** |
| Appliquer le plan B maintenant | Retire le risque principal | Utilise le seul droit de révision sur une difficulté qui peut se résorber ; les features de remplacement ne sont pas commencées non plus et ont leur propre coût d'entrée | Non |

### 8.3 Vérification des règles

| Règle ([#148](https://github.com/eric-faure-dunand/AREA/issues/148)) | État |
|---|---|
| Au moins 10 points | **12 points** (inchangé) |
| Chaque feature a sa raison d'apprentissage et son responsable | Raisons en section 2, responsables en section 5 ; aucune nouvelle feature |
| Répartition équitable entre les 5 membres | 3, 3, 2, 2, 2 points (section 5) |

### 8.4 Condition pour appliquer le plan B

À la revue du Milestone 2 (MVP), si les critères d'AI-NODE engagés au MVP (c1, c3, c8 dans [MVP_FEATURES.md §6](MVP_FEATURES.md#6-critères-visés-au-mvp)) ne sont pas observables, l'équipe applique le [plan B](#plan-b-révision-autorisée-une-seule-fois-au-milestone-2). C'est alors l'unique révision. Elle devra :

- garder **au moins 10 points** ;
- donner à chaque nouvelle feature **sa raison d'apprentissage** (même forme que la section 2) et **son responsable** ;
- rendre les points d'AI-NODE et d'AI-EVAL à **Eric et Soha**, pour que la répartition reste à 3, 3, 2, 2, 2 ;
- être consignée dans un ADR et dans l'analyse des changements ([MVP_PLAN_REVIEW.md](../management/MVP_PLAN_REVIEW.md)).

### 8.5 Ce qu'il faut pour que la décision tienne

- Livrer le moteur en priorité : [#119](https://github.com/eric-faure-dunand/AREA/issues/119), [#120](https://github.com/eric-faure-dunand/AREA/issues/120), [#128](https://github.com/eric-faure-dunand/AREA/issues/128).
- Continuer SEC-CRYPTO comme feature de secours pour le MVP ([MVP_FEATURES.md §4](MVP_FEATURES.md#4-plan-de-secours)).
- Reprendre la décision et son résultat dans le post-mortem ([#294](https://github.com/eric-faure-dunand/AREA/issues/294)).

