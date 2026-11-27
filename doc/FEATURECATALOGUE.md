# Catalogue des features additionnelles : lecture et analyse

## 1. Règles à retenir

- **Difficulté** : 1 = petite, 2 = moyenne, 3 = grande. Elle inclut les tests et la documentation, pas seulement le code.
- **Seuil à atteindre** : D ≥ 2 × M. Avec M = 5 membres, **D ≥ 10**. Le catalogue totalise 49 points.
- **Une feature est livrée seulement si tous ses critères sont observables.** Une feature partielle ne rapporte aucun point (elle reste utile pour le post-mortem et la défense).
- **Critères par document** : certains se valident par un document, qui doit contenir des affirmations **démontrables en direct**. Une affirmation non démontrable ne satisfait pas le critère.
- **Features SEC** : chacune demande en plus une **note de preuve** (modèle « Security Evidence », détail dans l'issue #43) couvrant : le scénario d'attaque, comment le reproduire, ce qui a été observé, la protection et où elle vit, le résultat protégé, ses limites.
- **Calendrier** : sélection décidée et justifiée au Plan, révisable **une seule fois** au MVP, puis gelée. Au MVP, il faut une progression observable sur au moins un tiers des points sélectionnés.
- **Conseil du sujet** : choisir contre les faiblesses du groupe, et sur plusieurs domaines si possible. Répartir l'effort équitablement entre les membres.

## 2. Vue d'ensemble

| Id | Thème | Cat. | Dépendances et règles de comptage |
|---|---|---|---|
| AI-EVAL | Évaluation de modèle | 2 | **Exige AI-NODE** ; les deux comptent |
| AI-GUARD | Défense contre l'injection de prompt | 2 | AI-NODE non requis ; implémentation déterministe partagée comptée une fois |
| AI-MULTIMODAL | Entrées multimodales | 2 | AI-NODE non requis ; implémentation déterministe partagée comptée une fois |
| AI-NODE | Nœud IA autonome | 3 | Aucune |
| AI-PROMPT | Versionnage des prompts | 1 | AI-NODE et AI-EVAL non requis ; implémentation déterministe partagée comptée une fois |
| AI-REVIEW | Validation humaine | 2 | AI-NODE non requis |
| ENG-ADMIN | Espace d'administration | 2 | Lien vers les enregistrements d'exécution si SYS-OBS est aussi choisie |
| ENG-ADR | Décisions d'architecture | 1 | Aucune |
| ENG-ASYNC | Exécution asynchrone | 3 | Aucune |
| ENG-EXT | Connecteurs extensibles | 2 | Aucune |
| ENG-RETRY | Reprises et idempotence | 2 | **Ne requiert jamais ENG-ASYNC** |
| ENG-TEMPLATES | Modèles partageables | 3 | Aucune |
| SEC-AUTH | Durcissement de l'authentification | 2 | Note de preuve |
| SEC-CRYPTO | Chiffrement au repos | 2 | Note de preuve |
| SEC-DEPS | Scan des dépendances | 1 | Note de preuve |
| SEC-GDPR | Conformité données personnelles | 2 | Note de preuve |
| SEC-SSRF | Protection SSRF | 2 | Note de preuve |
| SEC-THREAT | Modélisation des menaces | 3 | Note de preuve |
| SYS-BACKUP | Sauvegarde et restauration | 2 | Aucune |
| SYS-HEALTH | Contrôles de santé | 1 | Aucune |
| SYS-K8S | Orchestration de conteneurs | 3 | **Ne requiert jamais SYS-HEALTH ni SYS-SECRETS** |
| SYS-OBS | Observabilité | 3 | Aucune |
| SYS-RELEASE | Automatisation des releases | 2 | Son contrôle post-déploiement **ne requiert jamais SYS-HEALTH** |
| SYS-SECRETS | Gestion des secrets | 1 | Aucune |

Totaux par domaine : AI = 12, ENG = 13, SEC = 12, SYS = 12.

---

## 3. Domaine AI

### AI-EVAL · Évaluation de modèle (2)

> « Measure the behavior you claim instead of calling it intelligent. »

**Besoin réel** : mesurer objectivement la qualité d'un comportement IA, avec une référence stable, pour voir l'effet d'un changement de modèle.

**Critères**
- Un jeu étiqueté commité d'au moins **15 exemples**, avec la manière et l'auteur des étiquettes.
- Une commande reproductible calcule une métrique adaptée au cas d'usage, exécutée par l'évaluateur.
- La mesure tourne aussi contre l'implémentation **déterministe**, comme contrôle stable.
- Au moins **deux mesures datées** rendent un changement visible et identifient le modèle évalué.
- La doc relie besoin client, implémentation, métrique et limites (dont les faiblesses du jeu étiqueté).

**Points d'attention** : **exige AI-NODE** (à compter ensemble : 2 + 3 = 5 points). Le choix de la métrique est le vrai travail intellectuel.

### AI-GUARD · Défense contre l'injection de prompt (2)

> « Text written outside my company must not steer your robot, and my employees' names must not reach the model provider. »

**Besoin réel** : deux protections : un contenu externe ne doit jamais être traité comme une instruction, et les données personnelles ne doivent pas partir chez le fournisseur du modèle.

**Critères**
- Un corpus commité d'au moins **20 payloads d'attaque**, chacun avec l'effet visé ; une commande rapporte, par payload, que les clés déclarées sont inchangées et que l'effet n'a pas eu lieu.
- Un contenu tiers n'est jamais une instruction ; l'évaluateur suit un payload jusqu'au côté de la frontière où il atterrit.
- Les **catégories de données personnelles** retirées forment une liste fixe, documentée, dans la configuration du nœud.
- **Trois identifiants plantés** de ces catégories sont absents de la requête sortante, que l'évaluateur lit avant son départ.
- La sortie du nœud restaure ces trois identifiants **octet pour octet**.
- Les tentatives bloquées sont enregistrées avec **date et AREA d'origine**.
- Tout est démontré sur une implémentation qui **renvoie son entrée**, sans appel de modèle.

**Points d'attention** : le corpus de 20 attaques est le gros du travail. La pseudonymisation réversible doit être exacte.

### AI-MULTIMODAL · Entrées multimodales (2)

> « Turn my field team's voice notes and photos into something the automation can read. »

**Besoin réel** : transformer audio et images en texte exploitable par les nœuds suivants.

**Critères**
- Un nœud convertit un son ou une image produit par un nœud précédent en texte publié via les **key paths**, consommé par un nœud suivant.
- La représentation documentée des payloads non textuels **correspond au modèle de données**.
- Une implémentation déterministe renvoie le **même texte deux fois** pour la même entrée, sans modèle.
- Des limites de taille et de durée refusent un payload trop gros avec **un motif nommant la limite**.
- Un format non supporté est refusé au nœud et termine le run dans l'état documenté, **sans faire tomber la chaîne**.
- **Rétention et emplacement** des payloads sont énoncés, et vérifiables s'ils sont conservés.

**Points d'attention** : impose de décider comment transporter des binaires dans un modèle de données conçu pour des clés textuelles.

### AI-NODE · Nœud IA autonome (3)

> « Use a language model as a workflow capability without making the whole engine depend on one provider. »

**Besoin réel** : un nœud de workflow ordinaire qui appelle un modèle, derrière une abstraction remplaçable, avec un coût maîtrisé.

**Critères**
- Un nœud IA participe au workflow et aux key paths ordinaires.
- L'accès au modèle passe par une **abstraction** avec une implémentation réelle et une déterministe ; le choix est de la configuration.
- Les exécutions déterministes sont **reproductibles sans rien envoyer hors de la machine** (l'évaluateur lance deux fois et compare).
- Le coût est borné par des contrôles documentés (quota, timeout, taille), chacun démontré avec **ce que voit l'utilisateur** à l'atteinte.
- Un travail identique répété est servi **sans second appel sortant**.
- Un **dry run** montre ce qui serait demandé sans l'envoyer.
- Au moins **deux cas d'usage** avec formes d'entrée et de sortie déclarées et user stories crédibles.
- Les clés publiées sont déclarées **par instance** ; un key path vers une clé non déclarée est refusé à l'enregistrement.

**Points d'attention** : la plus grosse feature AI et la base de plusieurs autres (AI-EVAL l'exige). Elle touche directement le modèle de données entre nœuds.

### AI-PROMPT · Versionnage des prompts (1)

> « When a prompt change breaks the sorting, I want the old one back tonight and the two compared. »

**Besoin réel** : pouvoir revenir à une ancienne version d'un prompt et comparer deux versions sur les mêmes entrées.

**Critères**
- Chaque instruction envoyée à un modèle vit dans un **artefact versionné hors du code**, avec identifiant de version et date.
- La version utilisée par un nœud est une configuration ; un **rollback** prend effet au prochain run sans toucher au code.
- Une commande exécute deux versions sur un jeu commité d'au moins **10 entrées** et affiche la même mesure nommée pour chacune, côte à côte.
- La commande tourne **sans modèle**, sur une implémentation déterministe fournie par cette feature.
- Au moins **deux comparaisons datées** sont commitées avec les identifiants de version comparés.

**Points d'attention** : petite en difficulté, mais n'a de sens que s'il existe des prompts à versionner (donc un usage IA dans le produit).

### AI-REVIEW · Validation humaine (2)

> « Your product may draft the answer, but one of my people approves it, and I want to know what happens when nobody does. »

**Besoin réel** : un point d'arrêt humain dans un workflow, avec comportement défini en cas d'absence de réponse.

**Critères**
- Un nœud de review **suspend le run** ; rien après lui ne s'exécute.
- Un run suspendu **survit à un redémarrage** du serveur.
- Le web liste les reviews en attente avec la valeur produite avant ; une approbation **reprend la chaîne**.
- Une valeur **éditée avant approbation** est celle que reçoivent les nœuds suivants par les key paths.
- Un rejet termine le run en état **« rejected »**, distinct de « failed ».
- Une review sans réponse atteint l'**état terminal configuré après le délai configuré** (l'évaluateur le règle à une minute).
- Le **mobile** liste les reviews en attente ; agir dessus reste web uniquement.
- Aucun appel de modèle ; démontré sur une chaîne produisant une valeur constante.

**Points d'attention** : demande un état de run persistant et une reprise après redémarrage, donc un moteur d'exécution qui n'est pas purement en mémoire.

---

## 4. Domaine ENG

### ENG-ADMIN · Espace d'administration (2)

> « Support must administer the product without opening the database or stealing user credentials. »

**Besoin réel** : outils d'administration sûrs, qui n'exposent ni la base ni les jetons.

**Critères**
- Un **rôle administrateur** protège la zone ; un utilisateur normal est refusé.
- Inspecter et **désactiver** utilisateurs et services : un utilisateur désactivé ne peut plus s'authentifier, et les AREA dépendant d'un service désactivé cessent de se déclencher.
- Inspecter les AREA d'un utilisateur **sans apprendre ses jetons tiers**.
- Les actions administratives qui changent l'état sont **auditées** (acteur, heure).
- Si SYS-OBS est aussi choisie, la zone **renvoie vers** les enregistrements d'exécution au lieu de les dupliquer.

**Points d'attention** : touche le modèle d'authentification (rôles, désactivation) et le scheduler des hooks.

### ENG-ADR · Décisions d'architecture (1)

> « Leave the reasons behind important architecture choices, not a novel. »

**Besoin réel** : tracer le pourquoi des choix d'architecture, de façon concise.

**Critères**
- Au moins **3 ADR significatifs** commités, dont **un sur le moteur de workflow**, chacun disant **pourquoi il méritait un enregistrement**.
- Chacun donne contexte, **alternatives réelles**, décision et **conséquences acceptées**.
- Les alternatives sont rejetées **pour ce projet**, pas déclarées universellement mauvaises.
- Les ADR sont **datés, avec un statut** ; un ADR remplacé pointe vers son remplaçant.
- N'importe quel membre sait dire à quoi ressemblerait le produit sous **une option rejetée choisie par l'évaluateur**.

**Points d'attention** : le modèle d'ADR du processus (section 2.3 de `PROJECT_MANAGEMENT.md`) doit ajouter une rubrique « pourquoi cet ADR » et une rubrique « contexte ». Le dernier critère exige que **tous** les membres connaissent les alternatives.

### ENG-ASYNC · Exécution asynchrone (3)

> « A slow partner must not hold the whole product hostage or lose work. »

**Besoin réel** : un partenaire lent ne doit ni bloquer le produit ni faire perdre du travail.

**Critères**
- L'exécution d'un workflow continue **hors de la requête** qui l'a déclenchée, qui répond avant la fin du travail.
- Un **broker ou une file de jobs existant** porte le travail en attente, et le choix est justifié.
- Un **worker séparé** du serveur peut être arrêté, du travail mis en file, puis redémarré **sans perte**.
- Les attentes vers des tiers sont bornées par des **timeouts documentés**.
- La **capacité des workers** se règle par configuration.

**Points d'attention** : l'architecture proposée (conteneur `worker` séparé) s'y prête, mais il faut ajouter un broker. Coût réel élevé en tests (arrêt/redémarrage).

### ENG-EXT · Connecteurs extensibles (2)

> « A new integration should not require rewriting the engine. »

**Besoin réel** : ajouter un service sans toucher au moteur.

**Critères**
- Les implémentations de nœuds respectent une **interface commune documentée** (validation et exécution).
- Les types de nœuds s'**enregistrent au démarrage**, isolés de la logique d'exécution, **sans chargement dynamique de code tiers**.
- Le **dernier type de nœud ajouté n'a pas modifié le moteur** : son commit ne touche que le nouveau nœud et son enregistrement.
- `HOWTOCONTRIBUTE.md` contient une procédure reproductible, et un nœud trivial est ajouté **pendant la défense**.
- Une nouvelle Action ou REAction apparaît dans **`about.json`** sans second catalogue en dur ni changement de forme du payload.

**Points d'attention** : cohérente avec l'isolation de la logique métier déjà prévue ; l'enregistrement et le catalogue doivent venir de la même source.

### ENG-RETRY · Reprises et idempotence (2)

> « Transient errors should recover without performing the same side effect four times. »

**Besoin réel** : réessayer sur erreur transitoire sans dupliquer les effets de bord.

**Critères**
- Les nœuds en échec sont **réessayés automatiquement** un nombre borné de fois, avec des délais croissants, énoncés avant que l'évaluateur provoque l'échec.
- Les reprises **ne requièrent pas de broker**, et cette feature n'exige jamais ENG-ASYNC.
- Une REAction à effet de bord est **protégée contre les doublons** pendant une reprise, avec explication du mécanisme.
- Le travail épuisé est conservé dans un **dead letter store** (inspection et rejeu possibles).
- L'évaluateur supprime la cause de l'échec et **rejoue avec succès** un run en dead letter.
- Politique, tentatives et délais sont de la **configuration**.
- Le groupe explique comment **reprise, persistance et idempotence** dépendent les unes des autres.

**Points d'attention** : touche la persistance des runs et des étapes, et l'idempotence côté service tiers (clé d'idempotence ou vérification préalable).

### ENG-TEMPLATES · Modèles partageables (3)

> « I want to share an automation without sharing my credentials. »

**Besoin réel** : exporter et importer un workflow sans jamais exposer d'identifiants.

**Critères**
- Un utilisateur **exporte** une AREA depuis le web dans un **fichier portable unique sans identifiants ni jetons**.
- Un autre utilisateur l'**importe** et le lie à **ses propres abonnements** de services.
- Un abonnement manquant est signalé **par son nom**, et **rien n'est créé**.
- Une définition **altérée ou structurellement invalide** est rejetée à l'import, **rien n'est créé**.
- Le format est **documenté et versionné**, avec la politique pour les anciennes versions.

**Points d'attention** : classée 3 car elle demande un format versionné, une validation stricte et un lien avec les abonnements. La définition de workflow stockée en JSONB y contribue.

---

## 5. Domaine SEC

> Chaque feature SEC exige une **note de preuve** : scénario d'attaque, reproduction, observation, protection et emplacement, résultat protégé, limites.

### SEC-AUTH · Durcissement de l'authentification (2)

> « Nobody must abuse our login callback, and a bot must not try passwords all night without resistance or evidence. »

**Besoin réel** : résister aux abus du callback de connexion et aux attaques par force brute.

**Critères**
- Les cibles de redirection acceptées suivent une **liste d'autorisation exacte**, documentée avec qui la contrôle ; une cible proche mais invalide est rejetée.
- Un callback **non sollicité ou rejoué** est rejeté ; le groupe explique ce qui distingue la seconde tentative.
- L'**interception du code d'autorisation** est atténuée ; le groupe explique le mécanisme et ses limites (sans se contenter de le nommer).
- Les mêmes protections sont démontrées sur la **connexion mobile**.
- Inscription et authentification sont **limitées en débit**, avec limites documentées.
- Un dépassement renvoie le **statut HTTP dédié et un signal de réessai**, observé en rejouant la boucle d'attaque d'avant la limite.
- Un utilisateur légitime n'est **jamais bloqué définitivement**, et la récupération est énoncée.
- Les tentatives limitées sont enregistrées avec **adresse et heure, jamais les mots de passe**, et au moins **deux indicateurs** d'une telle attaque sont documentés.

**Points d'attention** : touche l'authentification de la base commune (OIDC) et le mobile ; la démonstration sur mobile ajoute du travail.

### SEC-CRYPTO · Chiffrement au repos (2)

> « Assume an attacker obtains the database. Limit what the dump reveals. »

**Besoin réel** : un dump de base ne doit pas révéler les jetons tiers.

**Critères**
- Montrer ce qu'un dump exposait **avant** le chiffrement et identifier les données sensibles.
- Les jetons tiers sont chiffrés au repos avec un **chiffrement authentifié** ; l'évaluateur lit du chiffré en base.
- La **clé vit hors** du code source, du dépôt et de la base, avec son approvisionnement documenté.
- **Aucun jeton**, en clair ou chiffré, n'apparaît dans les logs d'un run complet d'AREA.
- La **rotation des clés** est documentée, y compris le sort des données chiffrées avec l'ancienne clé.
- Un jeton **altéré d'un octet** est détecté et refusé.

**Points d'attention** : l'architecture prévoit déjà les jetons chiffrés en base (AES-GCM) ; la rotation est la partie la plus délicate.

### SEC-DEPS · Scan des dépendances (1)

> « Show that vulnerable dependencies become visible and actionable. »

**Besoin réel** : rendre visibles et traitables les vulnérabilités des dépendances.

**Critères**
- Un scan tourne automatiquement à chaque contribution sur **le serveur et les deux clients** (pipeline, hook de commit ou tâche planifiée).
- Un **seuil de sévérité** bloque les contributions, montré dans l'historique ou provoqué avec une dépendance vulnérable connue.
- Le **rapport courant** est accessible et le groupe explique sa trouvaille ouverte la plus grave.
- Les trouvailles acceptées consignent **justification et mesures compensatoires**.
- Le groupe explique comment une **nouvelle vulnérabilité divulguée** parvient à son attention.

**Points d'attention** : petite, mais couvre trois écosystèmes différents (Python, Node, Dart) si la stack B est retenue.

### SEC-GDPR · Conformité données personnelles (2)

> « A user must be able to know what personal data we hold, export it and have it deleted without a developer. »

**Besoin réel** : transparence, export et suppression des données personnelles en libre-service.

**Critères**
- Un **inventaire des données** commité relie données personnelles, finalité, lieu de stockage et durée de conservation.
- Un utilisateur authentifié **exporte ses données** depuis le web dans un fichier lisible par machine.
- La suppression de compte ne laisse aucune donnée personnelle en base hors ce qui est **documenté comme conservé volontairement**, avec justification.
- La suppression **révoque ou détruit les jetons tiers** délégués.
- La **rétention des enregistrements d'exécution** est énoncée et **appliquée techniquement**.
- Ce que signifie la suppression pour les **sauvegardes** est documenté (réécrites, expirées après un délai, ou rejouées à la restauration).

**Points d'attention** : forte synergie avec SYS-BACKUP et SEC-CRYPTO ; implique de savoir où est chaque donnée personnelle (modèle de persistance).

### SEC-SSRF · Protection SSRF (2)

> « User controlled outbound requests must not reach internal targets. »

**Besoin réel** : empêcher qu'une requête sortante pilotée par l'utilisateur atteigne le réseau interne.

**Critères**
- **Avant** la protection, démontrer l'attaque contre une cible contrôlée et en énoncer l'impact.
- Les adresses utilisateur en plages **privées, loopback et réservées** sont rejetées (l'évaluateur en essaie au moins trois).
- Une cible qui **se résout différemment** à la vérification et à la connexion est bloquée ; mécanisme et limites documentés.
- Les **redirections** ne sont pas suivies, ou sont revalidées avec les mêmes règles ; le choix est documenté.
- Les **schémas** acceptés suivent une liste d'autorisation documentée.
- Un appel bloqué laisse un **enregistrement** inspectable par un opérateur.
- Les appels sortants ont un **timeout et une taille de réponse maximale** ; l'évaluateur voit une cible lente ou trop grosse arrêtée.

**Points d'attention** : suppose que les REActions acceptent des URL fournies par l'utilisateur (par exemple un webhook) ; à prévoir dans les connecteurs.

### SEC-THREAT · Modélisation des menaces (3)

> « Explain a credible attack chain, what we would observe, and what stops it. »

**Besoin réel** : raisonner sur une chaîne d'attaque réaliste et prouver qu'on peut la détecter et la bloquer.

**Critères**
- Un modèle de menaces couvre **l'exécution des workflows et les appels sortants**, pas seulement la connexion, avec une méthode nommant **actifs, points d'entrée et frontières de confiance**.
- Une chaîne d'attaque plausible est documentée **pas à pas**, de l'accès initial à l'impact, dans le vocabulaire d'un **framework d'attaque reconnu**.
- Chaque étape donne sa **mitigation** et si elle est implémentée **aujourd'hui**.
- Chaque étape identifie **au moins une opportunité de détection** (ce que voit l'opérateur, et où).
- Le groupe **joue toute la chaîne** contre son environnement contrôlé et conserve la preuve de chaque étape.
- Au moins **deux indicateurs de détection** sont implémentés, et rejouer la chaîne les déclenche.

**Points d'attention** : classée 3 car il faut à la fois documenter, attaquer réellement et implémenter de la détection ; elle profite d'une base d'enregistrements d'exécution (SYS-OBS).

---

## 6. Domaine SYS

### SYS-BACKUP · Sauvegarde et restauration (2)

> « Do not tell me you have backups; restore one. »

**Besoin réel** : avoir des sauvegardes dont la restauration est prouvée.

**Critères**
- Des sauvegardes de base **horodatées** tournent selon un planning, **stockées hors du conteneur** de base.
- **Une seule commande** ou un script documenté restaure une sauvegarde.
- L'évaluateur **détruit des données** et voit une restauration réussie, le produit fonctionnant sur les données précédentes.
- La **perte de données maximale** est énoncée et découle du planning.
- Les jetons tiers dans les sauvegardes sont **chiffrés**, ou la doc dit ce qui les protège.

**Points d'attention** : synergie avec SEC-CRYPTO et SEC-GDPR.

### SYS-HEALTH · Contrôles de santé (1)

> « Tell me which dependency is failing. »

**Besoin réel** : un endpoint qui dit précisément quelle dépendance est en panne.

**Critères**
- Un endpoint HTTP lisible par machine rapporte **chaque dépendance séparément** : au minimum la base, les fournisseurs d'authentification tiers et ce qui exécute les hooks.
- La panne d'une dépendance requise fait passer la réponse en **statut d'échec**.
- L'évaluateur **arrête le conteneur de base** et la voit identifiée.
- Les vérifications sont **bornées** : réponse en **moins d'une seconde** même si une dépendance est injoignable.
- **Aucun secret, chaîne de connexion ni stack trace** n'est exposé.

**Points d'attention** : petite, très atteignable ; rend aussi service à la CI et à Docker Compose.

### SYS-K8S · Orchestration de conteneurs (3)

> « Run the product on an orchestrated cluster and survive the loss of one application instance. »

**Besoin réel** : faire tourner le produit sur Kubernetes avec tolérance à la perte d'une instance.

**Critères**
- Les **manifestes Kubernetes** de tout le produit sont versionnés dans un dossier dédié (déploiements, services, point d'entrée, configuration, secrets).
- Le produit tourne sur un cluster local ou managé **pendant la défense** ; l'évaluateur atteint le web par son point d'entrée.
- Le serveur tourne en **plusieurs réplicas** et continue de répondre quand l'évaluateur en supprime un.
- Configuration et secrets viennent d'**objets du cluster**, pas des images ni des fichiers de conteneur ; la feature porte ses propres sondes et son câblage de secrets minimaux.
- Le groupe **diagnostique un composant volontairement cassé** avec la ligne de commande du cluster.

**Points d'attention** : demande un serveur sans état (plusieurs réplicas) et un worker compatible avec plusieurs instances ; attention au scheduler des hooks (risque de double déclenchement, que la déduplication en base atténue).

### SYS-OBS · Observabilité (3)

> « I need to understand a workflow execution after it happened and see the product's behavior over time. »

**Besoin réel** : historique d'exécution fiable, métriques et tableau de bord.

**Critères**
- Chaque run écrit un **enregistrement persisté** : AREA, utilisateur, durée, nœuds exécutés avec entrées et sorties, résultat.
- Les runs terminés ne sont **jamais réécrits**, et l'application de cette règle est expliquée.
- Nombre de runs, taux d'échec et durée sont exposés en **HTTP dans un format documenté** qu'un outil de supervision du marché lit sans adaptation.
- Un **tableau de bord provisionné** démarre avec la stack, alimenté après quelques runs, **sans configuration manuelle**.
- Depuis le **web seul**, l'évaluateur apprend combien le produit a tourné sur une période et quelle AREA échoue le plus.
- Historique, métriques et vues web lisent **un seul magasin** d'enregistrements d'exécution.

**Points d'attention** : le modèle `runs` / `run_steps` déjà proposé en est la base ; la règle « jamais réécrit » doit être imposée (droits, trigger ou append-only).

### SYS-RELEASE · Automatisation des releases (2)

> « I want to know exactly which version is running, and get yesterday's back in minutes when today's breaks. »

**Besoin réel** : versions traçables et retour arrière rapide.

**Critères**
- Chaque intégration sur la branche principale **construit une fois** les images serveur et web, les **tague avec le commit** et les publie dans un registre ; l'évaluateur en tire une par son tag.
- Pousser un **tag de version** produit une release automatique référençant les images, portant l'**APK Android** et listant un **changelog** généré depuis l'historique.
- Le déploiement exécute **les images publiées** et ne construit jamais sur sa cible ; l'évaluateur rapproche la version rapportée par le produit d'une release et de son commit.
- Un déploiement dont le **contrôle post-déploiement échoue** est arrêté et la version précédente **remise sans action humaine** (historique ou casse volontaire en direct).
- Une commande ou action documentée **redéploie n'importe quelle release antérieure**, et l'évaluateur le fait.
- Un **badge d'état** dans le `README.md` montre l'état de la branche principale et mène à son dernier run.

**Points d'attention** : prolonge la CI/CD obligatoire de la base ; le produit doit exposer sa version.

### SYS-SECRETS · Gestion des secrets (1)

> « Prove secrets do not leak through source, images or logs. »

**Besoin réel** : démontrer l'absence de fuite de secrets.

**Critères**
- Un scan de secrets sur le contenu courant **et l'historique** est propre, ou chaque secret historique est documenté comme révoqué, avec preuve.
- Un **`.env.example`** complet documente chaque variable requise avec description et valeur factice.
- Un **clone neuf** configuré depuis ce fichier démarre un produit fonctionnel (l'évaluateur le fait).
- Les secrets atteignent les conteneurs par l'**environnement** ou un mécanisme de secrets d'orchestrateur, jamais par fichiers commités ni images.
- **Aucun secret** dans les logs d'un service ; l'évaluateur fait un `grep` sur un run complet.

**Points d'attention** : petite, mais à anticiper dès le départ : un secret commité tôt oblige à nettoyer ou révoquer.

---

## 7. Synergies et recoupements

| Combinaison | Pourquoi elle est cohérente |
|---|---|
| AI-NODE + AI-EVAL | AI-EVAL l'**exige** |
| AI-NODE + AI-GUARD + AI-PROMPT + AI-MULTIMODAL | Une **implémentation déterministe partagée** ne compte qu'une fois et sert à tous |
| SYS-OBS + ENG-ADMIN | L'admin renvoie vers les enregistrements d'exécution au lieu de les dupliquer |
| SYS-OBS + SEC-THREAT | Les indicateurs de détection s'appuient sur les enregistrements d'exécution |
| ENG-RETRY + ENG-ASYNC | **Indépendantes** (aucune ne requiert l'autre), mais complémentaires en architecture |
| SEC-CRYPTO + SEC-GDPR + SYS-BACKUP | Jetons chiffrés, suppression des jetons et devenir des sauvegardes sont liés |
| SYS-SECRETS + SEC-CRYPTO | Gestion de la clé de chiffrement hors du dépôt |
| SYS-K8S | Indépendante de SYS-HEALTH et SYS-SECRETS (elle porte ses propres sondes et secrets) |

## 8. Lecture transversale du coût

- **Les plus chères (3)** : AI-NODE, ENG-ASYNC, ENG-TEMPLATES, SEC-THREAT, SYS-K8S, SYS-OBS. Une seule peut occuper plusieurs membres une bonne partie du projet.
- **Les petites (1)** : AI-PROMPT, ENG-ADR, SEC-DEPS, SYS-HEALTH, SYS-SECRETS. Atteignables, mais leurs critères exigent des preuves en direct.
- **Les critères « en direct »** (casser un conteneur, détruire des données, rejouer une attaque, ajouter un nœud pendant la défense) demandent une préparation et une répétition de la démonstration. Le sujet recommande une vidéo de secours pour les tiers peu fiables.
- **Les critères qui engagent l'architecture** (reprise après redémarrage, persistance des runs, isolation du moteur, absence de jetons dans les logs) coûtent moins cher s'ils sont prévus dès le MVP que s'ils sont ajoutés après coup.
