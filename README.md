# Plan des tâches : rédaction du README.md

## 1. Contenu cible du README

| Rubrique | Contenu | Tâche(s) |
|---|---|---|
| 1. Présentation | Ce que fait le produit, à qui il sert, composants (serveur, web, mobile) | RM-2 |
| 2. Prérequis | Outils et versions (Docker, Docker Compose), ports utilisés, plateformes | RM-2 |
| 3. **Installation** | Clone, configuration (fichier d'exemple des variables d'environnement), commandes de construction et de lancement | RM-3 |
| 4. **Endpoints et artefacts obtenus** | Serveur (URL, description OpenAPI, interface navigable, catalogue des services), client web (URL), application Android (emplacement de l'APK, installation, adresse du serveur) | RM-4, RM-5, RM-6 |
| 5. **Fonctionnement** | Architecture (conteneurs, flux), workflows, hooks, exécution sans client ouvert | RM-7 |
| 6. **API publique** | Lien vers la description OpenAPI, authentification, format des erreurs, exemples | RM-8 |
| 7. Services, Actions et REActions | Catalogue disponible et configuration OAuth 2.0 de chaque service | RM-9 |
| 8. Features additionnelles | Renvois vers [doc/FEATURECATALOGUE.md](doc/FEATURECATALOGUE.md) (clé de chiffrement, sauvegarde, configuration du nœud IA, politique de reprise) | RM-10 |
| 9. Contribuer et documentation | Lien vers [HOWTOCONTRIBUTE.md](doc/HOWTOCONTRIBUTE.md) et [doc/](doc/) | RM-1 |

### Exemple de tableau des artefacts (à compléter avec les valeurs réelles)

| Élément | Résultat | Valeur |
|---|---|---|
| Serveur | URL de l'API | `http://localhost:[port]` |
| Serveur | Description OpenAPI et interface navigable | `[chemin]` |
| Serveur | Catalogue des services (`about.json`) | `[chemin]` |
| Client web | URL | `http://localhost:[port]` |
| Application Android | APK installable | `[chemin du fichier]` |

Les chemins, ports et commandes exacts dépendent de la stack retenue : ils ne sont **écrits qu'une fois vérifiés** sur la stack réelle.

## 2. Tâches

Estimations en story points (Fibonacci). Sprints : S1 à S3 = semaines 2 à 4 (MVP à la fin de S3) ; F = phase Final. Une dépendance « base » désigne une tâche de la base commune.

| ID | Tâche | Pts | Responsable | Sprint | Dépend de |
|---|---|---|---|---|---|
| RM-1 | Squelette du README : rubriques, conventions (langue, format des commandes), liens vers [HOWTOCONTRIBUTE.md](doc/HOWTOCONTRIBUTE.md) et [doc/](doc/) | 1 | Soha | S1 | — |
| RM-2 | Présentation du produit et prérequis (outils, versions, ports, plateformes) | 1 | Hilal | S2 | RM-1 |
| RM-3 | **Installation** : clone, configuration à partir du fichier d'exemple, commandes pour **construire et lancer la stack** | 2 | Hilal | S3 | Base : Docker Compose, fichier d'exemple des variables |
| RM-4 | **Serveur** : URL, description OpenAPI et interface navigable, catalogue des services | 1 | Eric | S3 | Base : OpenAPI servie, catalogue des services |
| RM-5 | **Client web** : URL, ce que l'on y trouve, langues disponibles | 1 | Florent | S3 | Base : client web dans Compose |
| RM-6 | **Application Android** : commande qui produit l'APK, emplacement du fichier, installation sur appareil ou émulateur, configuration de l'adresse du serveur | 2 | Hilal | S3 | Base : service de build de l'APK |
| RM-7 | **Fonctionnement** : schéma de l'architecture (conteneurs, flux), déroulement d'un workflow, hooks et déduplication des événements | 2 | Eric | S3 | Base : architecture du moteur, ADR du moteur (AD-2) |
| RM-8 | **API publique** : lien vers l'OpenAPI, authentification, format des erreurs, exemples de requêtes | 2 | Ana | S3 | Base : OpenAPI complète du MVP |
| RM-9 | **Services, Actions, REActions** : catalogue et configuration OAuth 2.0 de chaque service (créer l'application chez le fournisseur, redirections) | 2 | Ana | F | Sélection des services, base : connecteurs |
| RM-10 | **Features additionnelles** : section par feature avec renvoi vers [FEATURECATALOGUE.md](doc/FEATURECATALOGUE.md) (clé de chiffrement, commandes de sauvegarde et de restauration, configuration du nœud IA, politique de reprise) | 2 | Soha | F | X-1, AN-11, RT-9, SC-10, SB-8 |
| RM-11 | **Test « clone neuf » au MVP** : une personne qui n'a pas écrit le README suit les instructions sur une machine propre et consigne les écarts | 2 | Florent | S3 | RM-3 à RM-8 |
| RM-12 | **Mise à jour finale** du README et second test « clone neuf », par une autre personne | 2 | Soha | F | RM-9, RM-10, RM-11 |
| RM-13 | Contrôle automatique en CI : liens du README valides, commandes documentées présentes (au minimum lint du Markdown et vérification des liens) | 1 | Hilal | F | Base : CI |
| | **Total** | **21** | | | |

### Charge par membre pour le README

| Membre | Tâches | Points |
|---|---|---|
| Eric | RM-4, RM-7 | 3 |
| Ana | RM-8, RM-9 | 4 |
| Florent | RM-5, RM-11 | 3 |
| Soha | RM-1, RM-10, RM-12 | 5 |
| Hilal | RM-2, RM-3, RM-6, RM-13 | 6 |
| **Total** | | **21** |

Avec les features ([FEATURE_TASKS.md](doc/FEATURE_TASK.md)), la charge cumulée est de **26 à 28 points** d'effort par membre (Eric 28, Ana 26, Florent 28, Soha 28, Hilal 26). La base commune reste en dehors de ce calcul.

### Répartition par sprint

| Sprint | Points | Tâches |
|---|---|---|
| S1 | 1 | RM-1 |
| S2 | 1 | RM-2 |
| S3 (MVP) | 12 | RM-3 à RM-8, RM-11 |
| F | 7 | RM-9, RM-10, RM-12, RM-13 |

## 3. Principes de rédaction

- **Chaque commande est testée** avant d'être écrite : aucune commande copiée de mémoire ou d'un autre projet.
- **Aucun secret réel** dans le README : les variables sont décrites avec une valeur factice.
- **Cohérence avec le code** : le README est mis à jour dans la même PR que le changement qu'il décrit (Definition of Done de [PROJECT_MANAGEMENT.md](doc/Orga/PROJECT_MANAGEMENT.md)).
- **Sources uniques** : le README renvoie à l'OpenAPI et au catalogue des services plutôt que de les recopier, pour éviter qu'ils divergent.
- **Preuve de reproductibilité** : le test « clone neuf » (RM-11, RM-12) est la preuve que la documentation permet de construire et de lancer le produit.

## 4. Dépendances et risques

| Dépendance ou risque | Détail et atténuation |
|---|---|
| Docker Compose et APK de la base | RM-3 à RM-6 ne peuvent être écrites que lorsque la stack démarre. Prévoir leur rédaction dès que la base est testable en S3 |
| **S3 est chargé** (12 points de README en plus des features et du MVP) | Au MVP, RM-7 peut se limiter à un schéma, RM-8 à un lien et deux exemples ; compléter en F |
| La **sélection des services** n'est pas figée | RM-9 reste en F et suit le périmètre réellement livré |
| README et code divergent | Mise à jour dans la même PR, contrôle en CI (RM-13) |
| Une seule personne écrit tout | Rédaction répartie par rubrique, relecture croisée en PR |
| Langue du README à fixer | Décision à prendre avec l'équipe en S1 (RM-1) |
