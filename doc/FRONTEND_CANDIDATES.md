# Front-end : technologies candidates et grille de critères

## 1. Objectif

Une liste de technologies candidates et une grille de critères (sécurité incluse), prêtes pour le PoC.

Ce document **ne tranche pas** : il fixe les candidats, les critères, les poids et les expériences. Aucune note n'est renseignée avant d'avoir une preuve (section 8). La méthode est la même que pour la persistance ([PERSISTENCE_CANDIDATES.md](PERSISTENCE_CANDIDATES.md)) pour que les trois documents de sélection soient comparables : critères **éliminatoires** puis **pondérés**, la sécurité figurant dans les deux, double notation.

## 2. Exigences issues du sujet

### Client web

| Exigence | Conséquence sur le choix |
|---|---|
| Navigateurs courants | Compatibilité large, sans fonctionnalité expérimentale |
| **WCAG AA** | Outillage et composants permettant l'accessibilité, vérifiable par audit |
| **Au moins 2 langues** sur tout le parcours, de l'inscription à la création d'une AREA | Internationalisation maintenue et utilisable partout |
| **Builder de workflows** (web uniquement) : édition des nœuds et du mapping des données | Forme **libre mais justifiée** : canvas, liste d'étapes, assistant à formulaire |

### Client mobile

| Exigence | Conséquence sur le choix |
|---|---|
| Cible **Android** (iOS bonus) | Portabilité iOS comptée comme un bonus |
| **Adresse du serveur configurable** par l'utilisateur | Paramètre modifiable à l'exécution et persisté |
| **WCAG AA** et **2 langues** | Mêmes exigences que le web |
| Liste, active / désactive les workflows, montre ce qu'ils ont fait | Écrans de liste, bascules, historique ; **pas de builder mobile** |
| **APK installable** produit par la stack | Chaîne de build reproductible, dans Docker Compose |

### Pour les deux clients

- Présentation et interaction seulement : **la logique métier est sur le serveur**.
- Consomment l'API HTTP décrite en **OpenAPI**.
- **Découvrent le catalogue** des services via le serveur, sans le coder en dur.
- Responsives, visuellement cohérents, intuitifs (attendu final).
- **Frameworks full-stack fortement déconseillés** : les candidats sont évalués en mode client seul (par exemple Svelte **sans** SvelteKit, Angular **sans** rendu serveur).

## 3. Technologies candidates

### Client web

| Candidat | Famille | Raison de sa présence |
|---|---|---|
| **Vue 3 + Vite** (TypeScript) | Framework progressif | Prise en main douce ; bibliothèque de graphes de nœuds (Vue Flow) ; i18n dédiée |
| **React + Vite** (TypeScript) | Bibliothèque | Plus grand écosystème ; bibliothèque de graphes de nœuds (React Flow) ; nombreux composants accessibles |
| **Svelte** (sans SvelteKit) | Compilateur | Léger ; bibliothèque de graphes de nœuds (Svelte Flow) ; avertissements d'accessibilité à la compilation |
| **Angular** | Framework complet | Outillage intégré (i18n, formulaires, CLI) ; référence « tout compris » |

### Client mobile (Android)

| Candidat | Famille | Raison de sa présence |
|---|---|---|
| **Flutter** (Dart) | Multiplateforme, rendu propre | Un seul code ; APK par une commande de build ; système de sémantique d'accessibilité |
| **React Native** (Expo) | Multiplateforme, composants natifs | Partage du langage avec le web ; large écosystème |
| **Kotlin + Jetpack Compose** | Natif Android | Référence pour l'accessibilité Android et la chaîne de build standard |
| **Capacitor** | Application web empaquetée | Réutilisation du travail web ; borne basse en effort |

Les points ci-dessous sont des **hypothèses à vérifier par PoC**, pas des résultats.

| Candidat | À vérifier en PoC |
|---|---|
| Vue | Compatibilité avec une CSP stricte selon que les gabarits sont précompilés ; choix de la bibliothèque de composants accessibles |
| React | Nombre de choix à assembler (routage, formulaires, i18n) ; usage des API qui contournent l'échappement ; qualité des composants accessibles |
| Svelte | Taille de l'écosystème d'accessibilité et de tests ; maturité de l'i18n et du builder |
| Angular | Courbe d'apprentissage en une semaine ; disponibilité d'une bibliothèque de graphes de nœuds adaptée (à identifier) ; poids du build |
| Flutter | Taille et temps de la chaîne de build APK dans Docker ; comportement réel avec TalkBack |
| React Native | Faisabilité d'un build APK **local** dans Docker (sans service cloud) ; accessibilité des composants |
| Kotlin Compose | Courbe d'apprentissage pour l'équipe ; absence de partage de code avec le web |
| Capacitor | Accessibilité de la WebView avec TalkBack ; stockage sécurisé du jeton via un plugin ; sensation « non native » |

## 4. Grille de critères : client web

### 4.1 Critères éliminatoires (oui / non)

Un seul « non » élimine le candidat. Chaque réponse cite sa preuve.

| ID | Critère éliminatoire | Preuve attendue |
|---|---|---|
| **WE1** | Utilisable en **client seul**, sans framework full-stack, construit en fichiers statiques servis depuis un conteneur Docker Compose | Build reproductible dans Docker et page servie |
| **WE2** | Permet de construire un **éditeur de nœuds avec mapping de données** (bibliothèque ou implémentation faisable) | Prototype de builder (section 6) |
| **WE3** | Permet l'**internationalisation sur 2 langues** avec une solution maintenue | Page avec changement de langue |
| **WE4** | **Auditable avec axe-core** (en test automatisé) sur les pages produites | Exécution d'axe-core sur le PoC |
| **WE5** | Peut consommer une API décrite en **OpenAPI** (client généré ou typé) | Appel d'un endpoint d'exemple avec un client généré |
| **WS1** | **Échappe le contenu par défaut** (protection XSS) | Test : `<img src=x onerror=...>` saisi dans un champ s'affiche inerte |
| **WS2** | Fonctionne sous une **Content-Security-Policy stricte** (sans `unsafe-eval`) | PoC servi avec CSP stricte sans erreur |
| **WS3** | Chaîne de dépendances **auditable** (fichier de verrouillage et outil d'audit) | Rapport d'audit des dépendances du PoC |

### 4.2 Critères pondérés (total 100)

Note de **0 à 5** ; score = (note ÷ 5) × poids. Les poids sont une **proposition à valider en planning** avant de noter.

| ID | Critère | Poids | Ce qui est mesuré |
|---|---|---|---|
| WP1 | Accessibilité (WCAG AA) | 18 | Composants accessibles disponibles, gestion du focus, outils de test, effort réel pour respecter AA |
| WP2 | Builder de workflows | 15 | Bibliothèques existantes, effort pour un éditeur de nœuds et de mapping, utilisabilité au clavier |
| WP3 | Internationalisation | 8 | Maturité, pluriels, format des dates, chargement des traductions |
| WP4 | Intégration OpenAPI | 8 | Génération d'un client typé, validation, effort de mise à jour du contrat |
| **WP5** | **Sécurité (pondérée)** | **15** | Détail ci-dessous |
| WP6 | Responsive et cohérence visuelle | 10 | Bibliothèques de composants et de thèmes, système de design |
| WP7 | Testabilité | 8 | Tests unitaires et de bout en bout, intégration d'axe-core, exécution en CI |
| WP8 | Courbe d'apprentissage et compétences de l'équipe | 10 | Temps pour obtenir le PoC, expérience existante |
| WP9 | Performance et taille du build | 4 | Poids du bundle, temps de chargement |
| WP10 | Maturité, communauté, pérennité | 4 | Version stable, documentation, activité du projet |

#### Détail de WP5 : sécurité (15 points)

| ID | Sous-critère | Poids | Ce qui est mesuré |
|---|---|---|---|
| WP5.1 | Échappement et API dangereuses | 3 | Présence d'API qui contournent l'échappement et facilité de les éviter |
| WP5.2 | CSP et chaîne d'approvisionnement | 4 | Absence de dépendance à l'évaluation de code ; nombre de dépendances transitives |
| WP5.3 | Suivi des correctifs de sécurité | 4 | Historique des vulnérabilités, cadence des correctifs, support de la version retenue |
| WP5.4 | Gestion sûre des sessions et jetons côté client | 4 | Patterns documentés (cookies à accès restreint, stockage du jeton), absence de piège par défaut |

## 5. Grille de critères : client mobile

### 5.1 Critères éliminatoires (oui / non)

| ID | Critère éliminatoire | Preuve attendue |
|---|---|---|
| **ME1** | Produit un **APK installable** par une chaîne reproductible, exécutée **dans Docker Compose** | APK généré par un service de build et installé sur appareil ou émulateur |
| **ME2** | **Adresse du serveur configurable à l'exécution**, persistée, sans recompilation | Écran de configuration appelant l'API après changement |
| **ME3** | Peut consommer une API décrite en **OpenAPI** | Appel d'un endpoint avec un client généré |
| **ME4** | **Deux langues** avec changement de langue | Écran avec changement de langue |
| **ME5** | Expose l'accessibilité Android (**TalkBack**) et est **testable** (Accessibility Scanner ou tests de guideline) | Résultat d'un scan et d'un test sur un écran du PoC |
| **MS1** | Permet un **stockage sécurisé du jeton** (support du coffre de clés Android) | Jeton stocké et relu via le coffre, absent des fichiers de préférences en clair |
| **MS2** | **Contrôle du trafic en clair** et validation des certificats TLS | Trafic HTTP refusé par défaut, exception explicite et documentée pour le développement local |
| **MS3** | Permet une **connexion externe (OIDC / OAuth 2.0)** via le navigateur du système avec retour dans l'application | Flux de démonstration avec redirection de retour |

### 5.2 Critères pondérés (total 100)

| ID | Critère | Poids | Ce qui est mesuré |
|---|---|---|---|
| MP1 | Accessibilité Android | 18 | Sémantique, taille de police, zones tactiles, comportement avec TalkBack |
| MP2 | Chaîne de build APK dans Docker | 12 | Reproductibilité, taille de l'image, temps de build, absence de service cloud |
| **MP3** | **Sécurité (pondérée)** | **15** | Détail ci-dessous |
| MP4 | Internationalisation | 8 | Maturité, pluriels, formats |
| MP5 | Intégration OpenAPI | 8 | Génération d'un client typé, effort de mise à jour |
| MP6 | Écrans requis (listes, bascules, historique) | 8 | Rapidité pour obtenir un écran de liste avec actions et état de chargement |
| MP7 | Testabilité | 8 | Tests d'interface, exécution en CI |
| MP8 | Courbe d'apprentissage et compétences de l'équipe | 10 | Temps pour obtenir le PoC, expérience existante |
| MP9 | Performance et ressources | 5 | Démarrage, fluidité, taille de l'APK |
| MP10 | Maturité, communauté, pérennité | 5 | Version stable, documentation, activité |
| MP11 | Portabilité iOS (bonus) | 3 | Effort pour cibler iOS si le temps le permet |

#### Détail de MP3 : sécurité (15 points)

| ID | Sous-critère | Poids | Ce qui est mesuré |
|---|---|---|---|
| MP3.1 | Stockage sécurisé | 4 | Facilité d'utiliser le coffre de clés, qualité de la bibliothèque |
| MP3.2 | Flux OIDC / OAuth 2.0 mobile | 4 | Bibliothèque maintenue, support d'un échange de code protégé (PKCE), liste d'autorisation des redirections |
| MP3.3 | TLS et trafic en clair | 3 | Configuration de la politique réseau, épinglage de certificat possible |
| MP3.4 | Correctifs et chaîne d'approvisionnement | 4 | Historique des vulnérabilités, nombre de dépendances, outil d'audit disponible |

## 6. Forme du builder de workflows (web uniquement)

Le sujet laisse la forme libre mais exige qu'elle soit **justifiée**. Deux formes sont prototypées, avec **le même workflow** : un déclencheur, une condition, deux branches et au moins quatre réactions, avec un mapping `{{ trigger.subject }}`.

| Forme | Hypothèse de départ |
|---|---|
| **Canvas** (nœuds reliés) | Lisibilité visuelle du flux et du branchement ; accessibilité clavier et lecteur d'écran à prouver |
| **Liste d'étapes** | Plus simple à rendre accessible et à utiliser au clavier ; moins parlante pour visualiser la condition |

Grille de comparaison de la forme (critères pondérés notés de 0 à 5, avec preuve) :

| ID | Critère | Poids |
|---|---|---|
| BF1 | Accessibilité au clavier et au lecteur d'écran | 25 |
| BF2 | Lisibilité du flux et de la condition à deux branches | 20 |
| BF3 | Lisibilité et édition du mapping des données entre nœuds | 20 |
| BF4 | Gestion d'un nombre de nœuds **non borné** (aucun maximum structurel) | 15 |
| BF5 | Effort de mise en œuvre et de test | 10 |
| BF6 | Intuitivité pour un utilisateur sans formation | 10 |
| | **Total** | **100** |

Éliminatoire : la forme doit permettre de construire toute la chaîne **sans souris** (preuve : parcours complet au clavier). Une forme qui échoue sur ce point est écartée ou doit proposer une alternative.

Le choix de la forme dépend du choix du framework web (disponibilité d'une bibliothèque de graphes) : les deux décisions sont traitées ensemble et consignées dans un ADR.

## 7. Plan de PoC

Les mêmes scénarios sont joués pour **tous les candidats d'un client**, via Docker Compose. Le code d'exploration est committé et sert de preuve.

### Client web (4 candidats)

| PoC | Scénario | Critères concernés | Critère de réussite |
|---|---|---|---|
| W1 | Projet minimal, build dans Docker, servi en statique avec CSP stricte | WE1, WS2 | Page servie sans erreur de politique de sécurité |
| W2 | Page d'inscription avec sélecteur de 2 langues ; exécution d'axe-core | WE3, WE4, WP1, WP3 | Les deux langues s'affichent ; rapport axe sans violation bloquante, ou violations listées |
| W3 | Client généré depuis un OpenAPI d'exemple ; appel d'un endpoint et gestion d'une erreur déclarée | WE5, WP4 | Appel typé réussi ; erreur gérée selon la description |
| W4 | Liste de services construite depuis un catalogue d'exemple servi par le serveur (`about.json`) | Exigence de découverte | Aucun service codé en dur |
| W5 | Test d'échappement : contenu `<img src=x onerror=…>` affiché | WS1, WP5.1 | Contenu inerte |
| W6 | Audit des dépendances du projet | WS3, WP5.2, WP5.3 | Rapport d'audit produit |
| W7 | Prototype du builder en **canvas** (2 nœuds reliés, mapping éditable) | WE2, WP2, BF1 à BF6 | Workflow de référence éditable ; test clavier |
| W8 | Prototype du builder en **liste d'étapes** (même workflow) | WE2, WP2, BF1 à BF6 | Workflow de référence éditable ; test clavier |

### Client mobile (4 candidats)

| PoC | Scénario | Critères concernés | Critère de réussite |
|---|---|---|---|
| M1 | Projet minimal produisant un APK via un service Docker Compose, installé sur appareil ou émulateur | ME1, MP2 | APK installé et lancé ; temps de build noté |
| M2 | Écran de configuration de l'adresse du serveur, persistée, avec appel de l'API | ME2 | Changement d'adresse sans recompilation |
| M3 | Deux langues avec changement de langue | ME4, MP4 | Textes traduits sur l'écran de référence |
| M4 | Liste de workflows avec bascule activer / désactiver et historique d'exécution (données factices) | MP6 | Écrans fonctionnels avec états de chargement et d'erreur |
| M5 | Audit d'accessibilité : Accessibility Scanner, TalkBack, test de guideline si disponible | ME5, MP1 | Résultats consignés par candidat |
| M6 | Jeton stocké dans le coffre de clés ; trafic HTTP refusé par défaut avec exception documentée | MS1, MS2, MP3.1, MP3.3 | Jeton absent des préférences en clair ; trafic en clair refusé |
| M7 | Connexion externe via le navigateur du système avec redirection de retour | MS3, MP3.2 | Retour dans l'application avec le code reçu |
| M8 | Client généré depuis le même OpenAPI d'exemple | ME3, MP5 | Appel typé réussi |

### Tâches du plan

| ID | Tâche | Sprint | Pts |
|---|---|---|---|
| F1 | Valider candidats, poids et seuils de réussite en planning | 0 | 1 |
| F2 | Écrire les PoC W1 à W6 pour les 4 candidats web | 0 | 5 |
| F3 | Écrire les prototypes de builder W7 et W8 (canvas et liste d'étapes) | 0 | 5 |
| F4 | Écrire les PoC M1 à M4 pour les 4 candidats mobiles | 0 | 5 |
| F5 | Écrire les PoC M5 à M8 pour les 4 candidats mobiles | 0 | 5 |
| F6 | Noter (double notation), remplir les synthèses, rédiger le document de sélection | 0 | 3 |
| F7 | Consigner les choix dans des ADR (web, mobile, forme du builder) | 0 | 2 |

Total : **26 points**. C'est lourd pour un Sprint 0 d'une semaine : voir section 9.

## 8. Règles de notation et honnêteté

- Aucune note sans **preuve** : code du PoC, résultat mesuré ou documentation officielle.
- Chaque note est donnée par **deux personnes**, puis discutée ; les écarts de 2 points ou plus sont justifiés par écrit.
- Les poids ne changent pas après le début de la notation, sauf décision documentée.
- Départage si moins de 5 points d'écart : **accessibilité** (WP1 / MP1), puis **sécurité** (WP5 / MP3).
- Les hypothèses de la section 3 sont des **points à tester**, jamais des conclusions : un candidat n'est pas écarté « par réputation ».
- Les alternatives rejetées le sont **pour ce projet** (équipe, sujet, stack), pas déclarées mauvaises en général.
- Les PoC ratés ou contradictoires sont conservés dans le document de sélection pour le post-mortem.
- Chaque membre doit pouvoir expliquer le produit avec un candidat rejeté (utile à la défense et à ENG-ADR).

## 9. Risques

| Risque | Atténuation |
|---|---|
| **26 points de PoC en une semaine** : 8 candidats × plusieurs scénarios | Répartir par membre (un candidat par personne) ; si nécessaire, réduire les scénarios à ME1, ME2, ME5, MS1, WE4, WS2, W7, W8 en priorité et en consigner la raison |
| Build APK dans Docker long à mettre en place | Démarrer par M1 pour tous les candidats mobiles, car il élimine ceux qui échouent à ME1 |
| Bibliothèque de graphes absente pour un candidat web | Le consigner comme résultat (pas comme échec du PoC) |
| Notes biaisées par la préférence de l'équipe | Double notation, poids validés avant, preuves exigées |
