# Plan des tâches : features sélectionnées

## 1. Conventions

- **Points** : estimation d'**effort** en story points (Fibonacci), à recalibrer en planning. Ils ne sont **pas** les points de catégorie du catalogue (1, 2 ou 3).
- **Sprints** : S1, S2, S3 = semaines 2 à 4 (le **MVP** est livré à la fin de S3) ; **F** = phase Final, découpée en sprints d'1 semaine selon la durée restante.
- **Critères** : `c1`, `c2`… renvoient à la liste des critères d'acceptation de chaque feature (section 3).
- **Base** : une dépendance « base » désigne une tâche de la base commune (moteur de workflow, modèle de runs, stockage OAuth, worker, builder web, Docker Compose, CI), planifiée dans l'autre partie du découpage.
- Les tâches d'**ADR** de chaque feature sont intégrées à leur tâche de conception, ce qui alimente ENG-ADR.

## 2. Tâches par feature

### 2.1 AI-NODE · Nœud IA autonome (cat. 3) · responsable **Eric**, suppléant Ana

Critères : c1 le nœud participe au workflow et aux key paths ; c2 abstraction avec implémentation réelle et déterministe, bascule par configuration ; c3 exécutions déterministes reproductibles sans rien envoyer hors de la machine ; c4 coût borné (quota, timeout, taille), démontré avec ce que voit l'utilisateur ; c5 travail identique servi sans second appel sortant ; c6 dry run ; c7 au moins deux cas d'usage avec formes déclarées et user stories ; c8 clés publiées déclarées par instance, key path vers une clé non déclarée refusé à l'enregistrement.

| ID | Tâche | Critères | Pts | Resp. | Sprint | Dépend de |
|---|---|---|---|---|---|---|
| AN-1 | Contrat du nœud IA : interface d'abstraction du modèle, formes d'entrée et de sortie, clés déclarées par instance (+ ADR) | c1, c2, c8 | 3 | Eric | S1 | Base : modèle de données entre nœuds |
| AN-2 | Implémentation déterministe et bascule par configuration | c2, c3 | 2 | Eric | S2 | AN-1 |
| AN-3 | Implémentation réelle derrière l'abstraction (un fournisseur) | c2 | 3 | Eric | S2 | AN-1 |
| AN-4 | Intégration au moteur ; refus à l'enregistrement d'un key path vers une clé non déclarée | c1, c8 | 3 | Eric | S3 | AN-1, base : moteur et validation |
| AN-5 | Contrôles de coût (quota, timeout, taille), avec message visible par l'utilisateur à l'atteinte | c4 | 3 | Eric | F | AN-3 |
| AN-6 | Cache des requêtes identiques, sans second appel sortant | c5 | 2 | Eric | F | AN-3 |
| AN-7 | Dry run : afficher la requête qui serait envoyée sans l'envoyer | c6 | 1 | Eric | F | AN-1 |
| AN-8 | Deux cas d'usage : schémas d'entrée et de sortie, user stories crédibles | c7 | 2 | Soha | S3 | AN-1 |
| AN-9 | Tests unitaires et fonctionnels : clé refusée, deux exécutions identiques, limites de coût, cache | c3, c4, c5, c8 | 3 | Eric | F | AN-2 à AN-6 |
| AN-10 | Configuration du nœud IA dans le builder web (modèle, limites, clés déclarées) | c1, c8 | 2 | Hilal | F | AN-4, base : builder web |
| AN-11 | Documentation : où observer chaque critère, démonstration reproductible | c1 à c8 | 2 | Eric | F | AN-9 |
| | **Total AI-NODE** | | **26** | | | |

### 2.2 AI-EVAL · Évaluation de modèle (cat. 2) · responsable **Soha**, suppléant Eric

**Exige AI-NODE** : aucune mesure réelle n'est possible avant AN-2 (contrôle déterministe) et AN-3 (modèle réel).

Critères : c1 jeu étiqueté commité d'au moins 15 exemples, avec la façon et l'auteur des étiquettes ; c2 commande reproductible calculant une métrique adaptée, exécutée par l'évaluateur ; c3 mesure sur l'implémentation déterministe comme contrôle stable ; c4 au moins deux mesures datées, modèle évalué identifié ; c5 documentation reliant besoin, implémentation, métrique et limites (dont les faiblesses du jeu).

| ID | Tâche | Critères | Pts | Resp. | Sprint | Dépend de |
|---|---|---|---|---|---|---|
| AE-1 | Choisir le cas d'usage évalué et la métrique (+ ADR) | c2, c5 | 2 | Soha | S3 | AN-8 |
| AE-2 | Constituer le jeu étiqueté (≥ 15 exemples) et documenter qui a étiqueté, et comment | c1 | 3 | Soha | F | AE-1 |
| AE-3 | Commande reproductible de mesure | c2 | 3 | Soha | F | AE-2, **AN-2** |
| AE-4 | Mesure sur l'implémentation déterministe, comme contrôle | c3 | 1 | Soha | F | AE-3 |
| AE-5 | Deux mesures datées avec identification du modèle (changement de modèle ou de version) | c4 | 2 | Soha | F | AE-3, **AN-3** |
| AE-6 | Tests de la commande (stabilité du contrôle, cas d'erreur) | c2, c3 | 1 | Soha | F | AE-3 |
| AE-7 | Documentation : besoin → implémentation → métrique → limites, et où observer | c5 | 2 | Soha | F | AE-5 |
| | **Total AI-EVAL** | | **14** | | | |

### 2.3 ENG-RETRY · Reprises et idempotence (cat. 2) · responsable **Ana**, suppléant Eric

Critères : c1 reprises automatiques bornées avec délais croissants, énoncés avant la panne provoquée ; c2 aucun broker requis (ENG-ASYNC jamais exigée) ; c3 REAction à effet de bord protégée contre les doublons, mécanisme expliqué ; c4 travail épuisé conservé dans un dead letter store, inspectable et rejouable ; c5 l'évaluateur supprime la cause de l'échec et rejoue un run avec succès ; c6 politique, tentatives et délais en configuration ; c7 explication de la dépendance entre reprise, persistance et idempotence.

| ID | Tâche | Critères | Pts | Resp. | Sprint | Dépend de |
|---|---|---|---|---|---|---|
| RT-1 | Modèle d'étapes et de reprise : statuts, tentatives, clé d'idempotence (+ ADR) | c1, c2, c3, c7 | 2 | Ana | S2 | Base : modèle de runs et d'étapes |
| RT-2 | Reprises automatiques bornées avec délais croissants, planifiées en base par le worker (sans broker) | c1, c2 | 3 | Ana | S3 | RT-1, base : worker et hooks |
| RT-3 | Politique de reprise en configuration (tentatives, délais) | c6 | 1 | Ana | S3 | RT-2 |
| RT-4 | Idempotence des REActions à effet de bord (clé par étape, vérification côté connecteur) | c3 | 5 | Ana | F | RT-1, base : connecteurs |
| RT-5 | Dead letter store : conservation et consultation | c4 | 2 | Ana | F | RT-2 |
| RT-6 | Rejeu d'un run en dead letter | c4, c5 | 2 | Ana | F | RT-5 |
| RT-7 | Scénario de panne reproductible : service tiers factice qui échoue, puis est rétabli | c1, c5 | 1 | Ana | F | RT-2 |
| RT-8 | Tests : reprise, épuisement, absence de doublon, rejeu | c1 à c5 | 3 | Ana | F | RT-2 à RT-6 |
| RT-9 | Documentation : politique, interdépendance reprise / persistance / idempotence, où observer | c7 et tous | 2 | Ana | F | RT-8 |
| | **Total ENG-RETRY** | | **21** | | | |

### 2.4 SEC-CRYPTO · Chiffrement au repos (cat. 2) · responsable **Florent**, suppléant Ana

Critères : c1 montrer ce qu'un dump exposait avant le chiffrement et identifier les données sensibles ; c2 jetons tiers chiffrés avec un chiffrement authentifié, l'évaluateur lit du chiffré en base ; c3 clé hors du code, du dépôt et de la base, approvisionnement documenté ; c4 aucun jeton, en clair ou chiffré, dans les logs d'un run complet d'AREA ; c5 rotation documentée, y compris le sort des données chiffrées avec l'ancienne clé ; c6 jeton altéré d'un octet détecté et refusé.

| ID | Tâche | Critères | Pts | Resp. | Sprint | Dépend de |
|---|---|---|---|---|---|---|
| SC-1 | Inventaire des données sensibles et dump « avant » reproductible | c1 | 2 | Florent | S2 | Base : schéma de persistance, stockage OAuth minimal |
| SC-2 | Conception : chiffrement authentifié, format du blob (version de clé, nonce), emplacement de la clé (+ ADR) | c2, c3, c5 | 3 | Florent | S2 | SC-1 |
| SC-3 | Couche de chiffrement et déchiffrement des jetons, point d'accès unique à la table des connexions | c2, c6 | 4 | Florent | S3 | SC-2, base : stockage OAuth |
| SC-4 | Clé hors dépôt et hors base (variable d'environnement ou secret Compose), approvisionnement documenté | c3 | 2 | Florent | S3 | SC-2 |
| SC-5 | Rotation de clé : procédure, commande de rechiffrement, sort des anciennes données | c5 | 2 | Florent | F | SC-3 |
| SC-6 | Détection d'altération : test avec un octet modifié | c6 | 2 | Florent | F | SC-3 |
| SC-7 | Aucun jeton dans les logs d'un run complet d'AREA : filtre et test | c4 | 2 | Florent | F | SC-3, base : moteur |
| SC-8 | Tests : chiffrement, mauvaise clé, altération, rotation | c2, c5, c6 | 2 | Florent | F | SC-3 à SC-6 |
| **SC-9** | **Note de preuve « Security Evidence »** (section 4) | c1 à c6 | 3 | Florent | F | SC-1, SC-3, SC-6, SC-7 |
| SC-10 | Documentation : où observer chaque critère | c1 à c6 | 2 | Florent | F | SC-9 |
| | **Total SEC-CRYPTO** | | **24** | | | |

### 2.5 SYS-BACKUP · Sauvegarde et restauration (cat. 2) · responsable **Hilal**, suppléante Ana

Critères : c1 sauvegardes horodatées planifiées, stockées hors du conteneur de base ; c2 une commande ou un script documenté restaure une sauvegarde ; c3 l'évaluateur détruit des données et voit une restauration réussie, le produit fonctionnant sur les données précédentes ; c4 perte de données maximale énoncée, cohérente avec le planning ; c5 jetons tiers chiffrés dans les sauvegardes, ou protection documentée.

| ID | Tâche | Critères | Pts | Resp. | Sprint | Dépend de |
|---|---|---|---|---|---|---|
| SB-1 | Stratégie : outil, fréquence, rétention, emplacement hors du conteneur (+ ADR) | c1, c4 | 2 | Hilal | S2 | Base : choix de persistance |
| SB-2 | Service de sauvegarde planifiée dans Docker Compose, fichiers horodatés hors du conteneur de base | c1 | 3 | Hilal | S2 | SB-1, base : Compose |
| SB-3 | Script de restauration en une commande | c2 | 3 | Hilal | S3 | SB-2 |
| SB-4 | Scénario de démonstration : destruction de données, restauration, vérification du produit | c3 | 2 | Hilal | S3 | SB-3 |
| SB-5 | Énoncer et justifier la perte maximale à partir du planning | c4 | 1 | Hilal | S3 | SB-1 |
| SB-6 | Vérifier que les jetons restent chiffrés dans la sauvegarde, ou documenter la protection | c5 | 2 | Hilal | F | **SC-3**, SB-2 |
| SB-7 | Tests de sauvegarde et de restauration (en CI si possible) | c1, c2, c3 | 3 | Hilal | F | SB-3 |
| SB-8 | Documentation : commandes, perte maximale, où observer chaque critère | c1 à c5 | 2 | Hilal | F | SB-7 |
| | **Total SYS-BACKUP** | | **18** | | | |

### 2.6 ENG-ADR · Décisions d'architecture (cat. 1) · responsable **Soha**, suppléant : chaque auteur d'ADR

Critères : c1 au moins 3 ADR significatifs, dont un sur le moteur de workflow, chacun disant pourquoi il méritait un enregistrement ; c2 contexte, alternatives réelles, décision, conséquences acceptées ; c3 alternatives rejetées pour ce projet, pas déclarées universellement mauvaises ; c4 ADR datés, avec statut, les remplacés pointant vers leur remplaçant ; c5 chaque membre sait dire à quoi ressemblerait le produit sous une option rejetée choisie par l'évaluateur.

| ID | Tâche | Critères | Pts | Resp. | Sprint | Dépend de |
|---|---|---|---|---|---|---|
| AD-1 | Modèle d'ADR : contexte, « pourquoi cet ADR », alternatives, décision, conséquences, statut, date, remplaçant | c1, c2, c4 | 1 | Soha | S1 | — |
| AD-2 | ADR du moteur de workflow | c1, c2, c3 | 2 | Eric | S1 | AD-1, base : conception du moteur |
| AD-3 | ADR de la persistance | c1, c2, c3 | 1 | Ana | S1 | AD-1, document de sélection de persistance |
| AD-4 | ADR des clients (web, mobile, builder) | c1, c2, c3 | 1 | Florent | S1 | AD-1, document de sélection front-end |
| AD-5 | Revue croisée de tous les ADR : alternatives rejetées pour ce projet, statuts, liens | c3, c4 | 1 | Soha | S3 | AD-2 à AD-4, ADR de conception des features |
| AD-6 | Préparer l'oral « produit sous l'option rejetée » : fiche par ADR, entraînement de chaque membre | c5 | 2 | Soha | F | AD-5 |
| AD-7 | Documentation : index des ADR et où observer chaque critère | c1 à c5 | 1 | Soha | F | AD-6 |
| | **Total ENG-ADR** | | **9** | | | |

Les ADR de conception de chaque feature (AN-1, RT-1, SC-2, SB-1, AE-1) s'ajoutent à ceux-ci : le critère « au moins 3 » est largement couvert.

### 2.7 Tâches transverses

| ID | Tâche | Pts | Resp. | Sprint | Dépend de |
|---|---|---|---|---|---|
| X-1 | `docs/features.md` : matrice critère → où l'observer, pour les 6 features (squelette en S3, complète en F) | 2 | Soha | S3 puis F | AN-11, AE-7, RT-9, SC-10, SB-8, AD-7 |
| X-2 | Revue de risque d'AI-NODE avant le MVP : difficulté réelle, alerte du local manager si écart | 1 | Eric | S2 | AN-2, AN-3 |
| X-3 | Répétition des démonstrations en direct et enregistrements de secours | 3 | Tous | F | Toutes les features |
| X-4 | Point de contrôle MVP : au moins 4 points observables, décision éventuelle de révision de la sélection | 1 | Scrum Master | S3 | Tâches S3 |

## 3. Note de preuve SEC-CRYPTO (format « Security Evidence »)

Fichier : `docs/security/evidence/SEC-CRYPTO.md`. Tâche : **SC-9**. Contenu prévu pour chaque rubrique (à compléter avec les observations réelles) :

| Rubrique | Contenu prévu |
|---|---|
| **Feature** | SEC-CRYPTO. Affirmation démontrée : un dump de la base ne révèle aucun jeton tiers utilisable, et un jeton altéré est refusé |
| **Attack scenario** | Un attaquant obtient une copie de la base (dump ou volume). Cible : la table des connexions aux services. Action : lecture du dump. Impact sans protection : récupération de jetons OAuth 2.0 valides, utilisables auprès des services tiers. Le scénario part de l'environnement Docker Compose avec des **données factices**, sans mise en place manuelle non documentée |
| **Reproduction** | Procédure la plus courte : lancer la stack, créer une connexion factice, produire le dump, lire la table. Aucun vrai identifiant, jeton ou donnée personnelle |
| **Observed evidence** | Sortie du dump **avant** chiffrement (jeton lisible), puis **après** (texte chiffré uniquement) ; résultat du test d'altération ; log nettoyé d'un run complet sans jeton |
| **Protection** | Chiffrement authentifié des jetons dans la couche d'accès unique (chemin du module à indiquer), clé fournie hors dépôt et hors base, filtre de journalisation |
| **Verification** | Rejouer le dump sur le produit protégé et noter qu'aucun jeton n'apparaît ; modifier un octet d'un jeton chiffré et noter le refus ; rejouer la rotation et noter le sort des anciennes données |
| **Limits** | Non couvert : un attaquant qui obtient aussi la clé ou la mémoire du serveur, les jetons en transit, les anciennes sauvegardes non rechiffrées, la sécurité de l'hébergement de la clé. Hypothèses et risques résiduels à lister |

Règles de qualité (issues du sujet) : scénario **reproductible sans mise en place non documentée**, reproduction **sans vrais identifiants**, preuves **nettoyées** de tout secret. Chaque affirmation de la note doit pouvoir être **rejouée en direct** pendant la défense.

## 4. Dépendances entre features

| Dépendance | Détail |
|---|---|
| **AI-EVAL → AI-NODE** (exigée) | AE-3 attend AN-2 ; AE-5 attend AN-3 ; AE-1 attend AN-8 |
| **SYS-BACKUP → SEC-CRYPTO** (pratique) | SB-6 attend SC-3 : jetons chiffrés dans la sauvegarde |
| **ENG-ADR → toutes** | Les ADR de conception de chaque feature alimentent AD-5 |
| **ENG-RETRY ↔ AI-NODE** (aucune obligation) | La cache d'AN-6 et l'idempotence de RT-4 évitent toutes deux un second appel coûteux ; à coordonner sans les coupler |
| Aucune dépendance exigée | ENG-RETRY n'exige pas ENG-ASYNC (aucun broker dans RT-2) |

## 5. Charge par membre (features seulement)

| Membre | Tâches | Points |
|---|---|---|
| Eric | AN-1 à AN-7, AN-9, AN-11, AD-2, X-2 | 25 |
| Ana | RT-1 à RT-9, AD-3 | 22 |
| Florent | SC-1 à SC-10, AD-4 | 25 |
| Soha | AN-8, AE-1 à AE-7, AD-1, AD-5 à AD-7, X-1 | 23 |
| Hilal | SB-1 à SB-8, AN-10 | 20 |
| **Total** | | **115** |
| Partagés | X-3 (3), X-4 (1) | 4 |

Total des features et transverses : **119 points d'effort**. L'écart entre membres est de 5 points d'effort (20 à 25). Il ne comprend **pas** la base commune, où Eric et Ana portent seuls le serveur : voir les risques.

## 6. Répartition par sprint et objectif du MVP

| Sprint | Points | Contenu principal |
|---|---|---|
| S1 | 8 | AN-1, AD-1 à AD-4 |
| S2 | 18 | AN-2, AN-3, RT-1, SC-1, SC-2, SB-1, SB-2, X-2 |
| S3 | 27 | AN-4, AN-8, AE-1, RT-2, RT-3, SC-3, SC-4, SB-3 à SB-5, AD-5, X-1 (squelette), X-4 |
| F | 66 | Tout le reste, dont notes de preuve, tests, documentation, répétitions |

**Progrès observable au MVP** (le sujet demande au moins 1/3 des points, soit 4 sur 12) :

| Feature | Critères observables au MVP | Points |
|---|---|---|
| ENG-ADR | c1 à c3 (3 ADR dont le moteur, contenu complet, alternatives rejetées pour ce projet) | 1 |
| SYS-BACKUP | c2, c3 (restauration en une commande, démontrée après destruction) | 2 |
| AI-NODE | c1, c3, c8 (nœud dans un workflow, déterministe reproductible, clés déclarées) | 3 |
| SEC-CRYPTO | c1 (dump avant) et conception ; feature de secours si AI-NODE est en retard | progrès |
| ENG-RETRY | c1, c2, c6 (reprises bornées sans broker, configuration) | progrès |
| AI-EVAL | Conception validée (AE-1) | progrès |

Total engagé : **6 points** (ENG-ADR, SYS-BACKUP, AI-NODE) pour 4 requis. Décision, justification et plan de secours : [MVP_FEATURES.md](MVP_FEATURES.md) (#142). Les critères retenus, et ceux reportés au Final, sont détaillés dans [MVP_FEATURES.md §6](MVP_FEATURES.md#6-critères-visés-au-mvp) (#143).

## 7. Risques

| Risque | Atténuation |
|---|---|
| **S3 est chargé** (27 points de features, en plus des tâches du MVP) | Mesurer la vélocité dès S1 et recalibrer ; décaler SB-4 ou SB-5 en F si nécessaire |
| **La phase Final concentre 66 points** | Découper en sprints d'1 semaine selon la durée restante ; prioriser les critères à démontrer en direct |
| **AI-NODE trop difficile** : AI-EVAL tombe avec lui (−5 points) | X-2 avant le MVP ; plan B de `FEATURE_SELECTION.md` |
| **Eric et Ana portent le serveur de la base commune** | Vérifier la charge totale (base + features) en rétrospective ; transférer des tâches de documentation ou de test aux membres client |
| **Idempotence dépend des services tiers** (RT-4) | Valider connecteur par connecteur, l'explication du mécanisme étant déjà un critère |
| **Démonstrations fragiles** (panne provoquée, destruction de données, restauration) | X-3 : répétitions et enregistrements de secours |
| **Hilal sur le builder web (AN-10)** : à confirmer selon sa zone | Réaffecter à la personne web si besoin |
