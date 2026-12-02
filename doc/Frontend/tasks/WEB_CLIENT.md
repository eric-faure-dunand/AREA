# Plan des tâches : client web

Ce document liste les tâches nécessaires pour construire le client web, du Sprint 1 au rendu final.

## 1. Périmètre

Ce que le sujet demande au client web :

- les fonctionnalités utilisateur : **créer et confirmer un compte**, **s'authentifier**, **s'abonner aux services**, **créer des AREA et des workflows** ;
- le **builder de workflows**, disponible **uniquement sur le web** : édition des nœuds et du **mapping des données** entre eux ;
- la **compatibilité avec les navigateurs courants** ;
- attendu final : un client **responsive, visuellement cohérent et intuitif**.

Le client web ne fait que présenter et interagir : **la logique métier reste sur le serveur** (validation des workflows, exécution, credentials). Il consomme l'API décrite en OpenAPI et **découvre le catalogue des services** auprès du serveur, sans le coder en dur.

Hors de ce document :

| Sujet | Où c'est traité |
|---|---|
| Accessibilité (WCAG AA) et 2 langues, y compris le builder au clavier (L12) | #41, [ACCESSIBILITY_I18N_TASKS.md](ACCESSIBILITY_I18N_TASKS.md) |
| Rapport d'audit d'accessibilité | #48 |
| Choix du framework web et prototypes de builder (W7, W8) | #9, [FRONTEND.md](../../selection/technologies/FRONTEND.md) |
| Construction et service du client web dans Docker Compose (D4) | #42, [BUILD_AND_LAUNCH_TASKS.md](BUILD_AND_LAUNCH_TASKS.md) |
| Validation des workflows et mapping côté serveur | [WORKFLOW_ENGINE_TASKS.md](WORKFLOW_ENGINE_TASKS.md), [DATA_FLOW_TASKS.md](DATA_FLOW_TASKS.md) |

### Tâches web déjà comptées dans d'autres plans

Elles font partie du client web mais ne sont **pas recomptées** ici ; les tâches de ce plan s'appuient dessus.

| ID | Tâche | Plan | Responsable |
|---|---|---|---|
| U12 | Écrans web : inscription, « confirme ton compte », connexion, Google, déconnexion | [ACCOUNT_AUTH_TASKS.md](../../Orga/ACCOUNT_AUTH_TASKS.md) | Florent |
| U13 | Paramètres du compte : lier et retirer un fournisseur | [ACCOUNT_AUTH_TASKS.md](../../Orga/ACCOUNT_AUTH_TASKS.md) | Soha |
| C11 | Écran web des services : liste, statut, connecter, déconnecter, « à reconnecter » | [SERVICE_SUBSCRIPTION_TASKS.md](../../Orga/SERVICE_SUBSCRIPTION_TASKS.md) | Soha |
| D4 | Construire et servir le client web dans la stack | [BUILD_AND_LAUNCH_TASKS.md](BUILD_AND_LAUNCH_TASKS.md) | Florent |
| L2, L5, L6, L9, L12 | Traduction, palette accessible, composants accessibles, builder au clavier | [ACCESSIBILITY_I18N_TASKS.md](ACCESSIBILITY_I18N_TASKS.md) | Florent |

## 2. Décision à prendre : forme du builder

Le sujet laisse la forme du builder **libre mais justifiée**. Les candidats sont ceux de [FRONTEND.md §6](../../selection/technologies/FRONTEND.md#6-forme-du-builder-de-workflows-web-uniquement) :

| Forme | Pour | Contre |
|---|---|---|
| **Canvas** (nœuds reliés) | Le flux et la condition à deux branches se voient d'un coup d'œil | Accessibilité au clavier et au lecteur d'écran difficile ; demande souvent une bibliothèque de graphes |
| **Liste d'étapes** | Simple à rendre accessible et à tester ; le nombre de nœuds non borné est naturel (on ajoute une ligne) | La condition à deux branches est moins visuelle |
| **Assistant à formulaire** | Très guidé pour une AREA simple (1 Action → 1 REAction) | Peu adapté à un workflow long avec condition et mapping entre réactions |

La décision est prise par le groupe **à partir des prototypes W7 et W8** et de la grille BF1 à BF6 de FRONTEND.md, puis consignée dans un ADR (WB1). Le critère éliminatoire reste : **toute la chaîne se construit sans souris**.

Les tâches du builder ci-dessous (WB3 à WB9) sont écrites **indépendamment de la forme** : elles décrivent ce que l'utilisateur doit pouvoir faire. Seule WB4 change de contenu selon la forme retenue.

## 3. Calendrier

| Sprint | Période | Objectif web |
|---|---|---|
| 0 | jusqu'au lundi 30/11, 14h | Plan, prototypes du builder |
| 1 | 30/11 → 04/12 | Socle : projet, CI, client API, navigation, charte |
| 2 | 07/12 → 11/12 | Compte (U12) et premiers écrans du builder |
| 3 | 14/12 → 18/12 | **MVP** : créer le workflow NASA (trigger, condition, 2 réactions, mapping) depuis le web |
| Final | après le MVP | Workflow de 4 réactions ou plus, historique, robustesse, responsive, navigateurs, finitions |

## 4. Tâches

Estimations en story points (Fibonacci). « Serveur : … » désigne un endpoint qui doit exister côté serveur avant de commencer la tâche.

### A. Socle (Sprint 1)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| WC1 | Initialiser le projet web : structure des dossiers, linter, formateur, framework de test, un test d'exemple | 2 | Florent | 1 | #9 (choix du framework) | `lint` et `test` passent en local sur un projet vide |
| WC2 | Brancher le client web sur la CI : lint, tests et build à chaque PR | 2 | Florent | 1 | WC1, CI en place (#49) | Une PR avec un test en échec est marquée en rouge |
| WC3 | Client API généré depuis la description OpenAPI, avec gestion commune des erreurs (serveur injoignable, 401, 4xx, 5xx) et adresse du serveur fournie par la configuration | 3 | Florent | 1 | WC1, OpenAPI servie par le serveur | Un changement de l'OpenAPI qui casse le client est détecté à la compilation ou par un test ; aucune URL codée en dur |
| WC4 | Navigation et routes : séparation des pages « non connecté » et « connecté », redirection vers la connexion à l'expiration de la session | 2 | Soha | 1 | WC1 | Une page protégée ouverte sans session redirige vers la connexion puis revient à la page demandée |
| WC5 | Charte visuelle et composants de base partagés (mise en page, boutons, champs, messages d'erreur, états de chargement et vides), alignés avec le mobile | 3 | Soha | 1 | WC1, L5 | Une page de démonstration montre tous les composants ; les mêmes éléments portent le même nom sur web et mobile |

### B. Compte et services (Sprints 2 et 3)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| WC6 | Gestion de la session côté web : stockage du jeton choisi avec le serveur (cookie `HttpOnly` de préférence), déconnexion, aucun jeton dans l'URL ou les journaux | 2 | Florent | 2 | WC3, U12 | Le jeton n'est pas lisible par le JavaScript de la page si le cookie est retenu ; la déconnexion invalide la session |
| WC7 | Catalogue des services affiché depuis l'endpoint de découverte : Services, Actions, REActions, paramètres et clés publiées | 2 | Soha | 2 | WC3, Serveur : découverte des services (DF2) | Un service ajouté côté serveur apparaît sur le web sans modifier le code web |
| WC8 | Tableau de bord : liste des workflows de l'utilisateur (nom, état actif ou inactif, dernière exécution), activation et désactivation, suppression avec confirmation | 3 | Soha | 3 | WC4, WC5, Serveur : liste et activation des workflows | Un workflow activé sur le web est vu actif sur le mobile ; en cas d'erreur, l'interrupteur revient à son état précédent |

### C. Builder de workflows (Sprints 0 à 3, MVP)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| WB1 | **Décider la forme du builder** à partir des prototypes W7 et W8 (grille BF1 à BF6), et rédiger l'ADR qui la justifie | 2 | Florent | 0 | F3 de FRONTEND.md (prototypes) | ADR commité : forme retenue, alternatives rejetées pour ce projet, preuve du parcours au clavier |
| WB2 | Modèle du workflow côté client, aligné sur le format du serveur : trigger, liste de nœuds non bornée, condition, branches, paramètres ; chargement et sérialisation | 3 | Florent | 2 | WC3, format de workflow du serveur (ME, DF1) | Un workflow chargé puis réenregistré sans modification est identique ; aucun maximum de nœuds dans le code |
| WB3 | Choisir le **trigger** : service, Action et paramètres, avec les formulaires générés depuis le catalogue | 3 | Soha | 2 | WB2, WC7 | Les paramètres affichés viennent du catalogue ; un service non connecté est signalé avec un lien vers la page des services |
| WB4 | Éditer la structure : ajouter, supprimer, réordonner des réactions ; ajouter **une** condition à deux branches et placer les réactions dans chaque branche (rendu selon la forme choisie en WB1) | 5 | Florent | 2-3 | WB1, WB2 | Le workflow MVP et le workflow Final de [WORKFLOWS.md](../../architecture/WORKFLOWS.md) se construisent ; une seconde condition est impossible à ajouter |
| WB5 | Configurer une **réaction** : service, REAction et paramètres, formulaires générés depuis le catalogue | 3 | Soha | 3 | WB2, WC7 | Toute REAction du catalogue est configurable sans code spécifique au service |
| WB6 | Configurer la **condition** : valeur à tester, opérateur de la liste fermée (`equals`, `contains`, `greater_than`, `less_than`), valeur attendue | 2 | Soha | 3 | WB4 | Seuls les opérateurs autorisés sont proposés ; la condition du MVP (`media_type` equals `"image"`) se saisit |
| WB7 | **Mapping des données** : insérer `{{ nœud.clé }}` dans un paramètre en choisissant parmi les clés des **nœuds antérieurs** (trigger et réactions), avec aperçu lisible | 5 | Florent | 3 | WB3, WB5, clés publiées dans le catalogue (DF2) | Seules les clés des nœuds antérieurs sont proposées ; `{{ node_3.event_url }}` du workflow Final se saisit sans taper la syntaxe à la main |
| WB8 | Enregistrement et **erreurs de validation** du serveur : afficher le message sur le **nœud fautif**, conserver la saisie | 3 | Soha | 3 | WB4 à WB7, Serveur : validation à l'enregistrement | Une référence vers un nœud postérieur renvoyée par le serveur met en évidence le bon nœud ; rien n'est perdu |
| WB9 | Création rapide d'une **AREA** (1 Action → 1 REAction) : parcours court qui produit un workflow ordinaire, modifiable ensuite dans le builder | 2 | Soha | 3 | WB3, WB5 | Une AREA se crée en moins d'une minute et s'ouvre ensuite dans le builder |
| WB10 | Tests fonctionnels du parcours MVP : connexion → création du workflow NASA (trigger, condition, 2 réactions, mapping) → activation | 3 | Florent | 3 | WB3 à WB8, WC8 | Les tests tournent en CI et couvrent au moins un cas d'échec de validation |

### D. Final

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| WC9 | Modifier un workflow existant (y compris actif) et dupliquer un workflow | 2 | Soha | Final | WB8 | Une modification enregistrée est prise en compte au prochain run ; la copie est indépendante de l'original |
| WC10 | Historique d'un workflow : liste des exécutions (date, statut) et détail des étapes (succès, échec, clé manquante, message d'erreur) | 3 | Soha | Final | WC8, Serveur : historique des exécutions | Une exécution déclenchée par un hook apparaît avec le statut de chaque nœud |
| WB11 | Builder sur un **long workflow** : au moins 4 réactions dans une branche, et test avec 20 réactions (lisibilité, défilement, performance) | 3 | Florent | Final | WB4 à WB7 | Le workflow « Review demandée » se construit et reste lisible ; 20 réactions s'éditent sans ralentissement visible |
| WC11 | Robustesse : session expirée, service révoqué ou « à reconnecter » dans un workflow, serveur coupé pendant l'édition | 3 | Florent | Final | WC6, WB8, C11 | Chaque cas affiche un message compréhensible et propose une action ; une saisie en cours n'est pas perdue |
| WC12 | **Responsive** : téléphone, tablette, ordinateur, zoom à 200 % ; le builder reste utilisable sur un écran étroit (éventuellement en mode simplifié) | 3 | Soha | Final | WC5, WB11 | Aucun défilement horizontal ni bouton inaccessible à 360 px de large et à 200 % de zoom |
| WC13 | **Compatibilité navigateurs** : définir la liste (deux dernières versions de Chrome, Firefox, Safari, Edge), configurer le build en conséquence, tester le parcours principal sur chacune | 3 | Florent | Final | WB10 | Une matrice navigateurs × parcours est commitée avec le résultat de chaque essai ; les tests fonctionnels tournent sur au moins Chromium et Firefox en CI |
| WC14 | **Cohérence et intuitivité** : relecture de la charte sur toutes les pages, test avec 3 personnes extérieures au projet qui créent une AREA puis le workflow Final sans aide, corrections | 3 | Soha | Final | WC9 à WC12 | Les observations et les corrections sont notées ; chaque blocage observé a une correction ou une justification |
| WC15 | Sécurité côté client : aucun secret dans le code livré, contenu affiché échappé (pas d'injection de HTML depuis les paramètres ou les données des services), en-têtes de sécurité définis avec le serveur | 2 | Florent | Final | WC6 | Un paramètre contenant `<script>` s'affiche comme du texte ; le build ne contient aucune clé |
| WC16 | Compléter les tests unitaires et fonctionnels des chemins de succès et d'échec importants | 3 | Soha | Final | WC9 à WC15 | Chaque page a au moins un test de succès et un test d'échec |
| WC17 | Documentation du client web : lancement, configuration de l'adresse du serveur, structure du code, ajout d'une page, justification du builder (renvoi vers l'ADR) | 2 | Florent | Final | WC16, WB1 | Un autre membre lance le client et ajoute une page en suivant uniquement la documentation |
| WC18 | Démonstration web : scénario (inscription → abonnement → AREA → workflow Final), données de test, vidéo de secours | 2 | Soha | Final | WC16 | La démonstration est répétée et la vidéo est disponible |

**Total : 79 points** (socle 12, compte et services 7, builder MVP 31, final 29).

### Répartition

| Membre | Tâches | Points |
|---|---|---|
| Florent | WC1, WC2, WC3, WC6, WB1, WB2, WB4, WB7, WB10, WB11, WC11, WC13, WC15, WC17 | 40 |
| Soha | WC4, WC5, WC7, WC8, WB3, WB5, WB6, WB8, WB9, WC9, WC10, WC12, WC14, WC16, WC18 | 39 |
| **Total** | | **79** |

Florent porte déjà U12, D4 et les tâches web d'accessibilité et de langues (#41) ; Soha porte C11 et U13. La charge est à revoir en sprint planning avec ces tâches et les features ([OWNERSHIP.md](../OWNERSHIP.md)) : si elle est trop lourde, Hilal peut reprendre WC13 ou WC14 en Final, une fois le mobile stabilisé.

## 5. Dépendances envers le serveur

Le client web ne fait que consommer l'API. Ces endpoints doivent exister et être décrits dans l'OpenAPI avant les tâches qui en dépendent :

| Endpoint (nom provisoire) | Nécessaire pour | Sprint |
|---|---|---|
| Description OpenAPI servie | WC3 | 1 |
| Inscription, confirmation, connexion locale et OIDC | U12, WC6 | 2 |
| Découverte des services, avec paramètres et clés publiées de chaque Action et REAction | WC7, WB3, WB5, WB7 | 2 |
| Format de workflow et création / modification avec validation à l'enregistrement, erreurs qui nomment le nœud fautif | WB2, WB8 | 2-3 |
| Liste des workflows, activation, suppression | WC8 | 3 |
| Connexion d'un service (OAuth2) et statut | C11, WB3 | 3 |
| Historique des exécutions et de leurs étapes | WC10 | Final |

## 6. Risques

| Risque | Atténuation |
|---|---|
| La forme du builder est décidée tard, et WB4 et WB7 sont bloquées | WB1 en Sprint 0 sur la base des prototypes ; WB2, WB3 et WB5 (modèle et formulaires) ne dépendent pas de la forme et peuvent avancer |
| Un canvas est retenu mais il est difficile à rendre accessible au clavier | Critère éliminatoire de FRONTEND.md : sans parcours au clavier, la forme est écartée ou complétée d'une vue liste (L12) |
| Le format de workflow ou le catalogue du serveur change pendant le développement | Client généré depuis l'OpenAPI (WC3) : un changement cassant est détecté en CI ; serveur factice qui respecte l'OpenAPI pour avancer sans attendre |
| Le mapping des données est peu intuitif pour un utilisateur sans formation | Sélection des clés dans une liste plutôt que saisie de la syntaxe (WB7) ; test avec des personnes extérieures (WC14) |
| Comportements différents selon les navigateurs, découverts tard | Liste des navigateurs fixée tôt, tests fonctionnels sur Chromium et Firefox en CI dès WB10, matrice complète en WC13 |
| Le builder repose sur une seule personne | Florent et Soha se partagent le builder (WB2 à WB10) et se relisent mutuellement ; documentation WC17 |
