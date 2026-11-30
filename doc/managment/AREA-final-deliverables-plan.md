# Plan des tâches : livrables du rendu final

## 1. Périmètre et calendrier

Ce plan complète le découpage de la base commune et des features sélectionnées. Il ne remplace pas les tâches spécialisées déjà détaillées, notamment dans [`MOBILE_CLIENT_TASKS.md`](./MOBILE_CLIENT_TASKS.md), [`ACCESSIBILITY_I18N_TASKS.md`](./ACCESSIBILITY_I18N_TASKS.md) et [`ACCESSIBILITY_AUDIT_TASK.md`](./ACCESSIBILITY_AUDIT_TASK.md).

Le calendrier suit [`ChoixEtJustificationMethode.md`](../ChoixEtJustificationMethode.md) : Sprint 0 = Plan, Sprints 1 à 3 = MVP, puis sprints hebdomadaires de la phase Final. La date du rendu final n'étant pas fixée dans les documents présents, les tâches sont positionnées par rapport au rendu : **F-3**, **F-2**, **F-1** (trois, deux et une semaines avant), puis **F-0** (semaine du rendu). Si la phase Final dure moins de quatre semaines, ces créneaux seront regroupés en sprint planning en préservant les dépendances.

**Hypothèse de planification :** les cinq membres sont disponibles pour les répétitions finales. Les tâches transverses sont réparties entre Eric, Ana, Florent, Soha et Hilal ; les responsables définitifs et échéances seront validés sur GitHub Projects.

## 2. Produit complet : base commune et features sélectionnées

| ID | Tâche | Pts | Responsable proposé | Période | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| F1 | Vérifier le périmètre de la base commune : serveur, web, Android, comptes confirmés, login local/OIDC, services OAuth2, hooks autonomes, workflows et conditions, key paths, découverte des services | 3 | Eric (coordination), tous (validation) | F-3 | MVP, backlog de la base commune | Matrice des exigences du sujet avec lien vers test, écran ou scénario reproductible pour chaque exigence ; aucune exigence oubliée |
| F2 | Finaliser l'intégration serveur–web–mobile et vérifier que les deux clients proposent les mêmes Services, Actions et REActions utiles | 5 | Ana (coordination), Florent et Hilal (clients) | F-3 à F-2 | F1, endpoints OpenAPI, écrans web et mobile | Parcours complets testés sur les deux clients ; détection et erreurs documentées ; catalogue fourni par le serveur |
| F3 | Finaliser les six features sélectionnées et réunir les preuves de **tous** leurs critères : AI-NODE, AI-EVAL, ENG-RETRY, ENG-ADR, SEC-CRYPTO, SYS-BACKUP | 5 | Chaque responsable selon [`OWNERSHIP.md`](./OWNERSHIP.md) ; Soha coordonne | F-3 à F-2 | MVP, implémentations des six features | Tableau des critères avec preuve reproductible et responsable ; le total de points livrés est recalculé honnêtement (feature incomplète = 0 point) |
| F4 | Vérifier la construction et le lancement reproductibles avec Docker Compose, l'accès serveur/web et la production d'un APK Android installable | 3 | Hilal (mobile), Eric (serveur), Florent (web) | F-2 | F2, configuration Compose | Un membre repart d'un environnement propre, suit les commandes documentées, démarre la pile et installe l'APK |
| F5 | Finaliser les tests unitaires/fonctionnels (succès et échecs), la conformité OpenAPI, la CI, les comportements des hooks et la fiabilité des workflows | 5 | Ana (serveur), Florent (web), Hilal (mobile) | F-2 à F-1 | F2, F3, F4 | Lint, tests et build passent sur une PR ; écarts OpenAPI détectés ; cas d'erreur et non-duplication observables |
| F6 | Vérifier les seuils du sujet et la démonstration de la base commune : services `S ≥ 1 + M`, au moins la moitié nécessitant OAuth2, `A + R ≥ 2M + 2`, difficulté sélectionnée `D ≥ 2M` | 2 | Eric (coordination) | F-1 | F1, F2, F3 | Comptage documenté sur les fonctionnalités réellement accessibles depuis le client le moins complet ; pour M = 5, S ≥ 6, A + R ≥ 12, D ≥ 10 |

## 3. Documentation et accessibilité

| ID | Tâche | Pts | Responsable proposé | Période | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| F7 | Mettre à jour `README.md` : installation, lancement Compose, clients, production de l'APK, configuration, commandes de tests, API publique et lien vers l'OpenAPI navigable | 3 | Eric, avec relecture de Hilal et Florent | F-2 à F-1 | F4, F5 | Un membre qui découvre le dépôt peut installer, lancer et tester le produit uniquement avec le README |
| F8 | Mettre à jour [`HOWTOCONTRIBUTE.md`](../HOWTOCONTRIBUTE.md) : ajouter un Service, une Action, une REAction et un type de nœud, conventions et vérifications | 3 | Ana, relecture Soha | F-2 à F-1 | F2, F5, architecture des connecteurs | Procédure suivie par un autre membre pour ajouter un petit composant sans instructions orales |
| F9 | Réaliser les audits finaux web et mobile, corriger ou justifier les constats et committer le rapport honnête d'accessibilité | 3 | Soha (rapport), Ana (audit web), Hilal (audit mobile) | F-2 à F-1 | Fonctionnalités des clients stabilisées, tâches D1 à D4 de [`ACCESSIBILITY_AUDIT_TASK.md`](./ACCESSIBILITY_AUDIT_TASK.md) | Rapport avec outils, écrans, dates, mesures, corrections, défauts non corrigés et limites ; comparer MVP et Final |
| F10 | Vérifier les deux langues sur le parcours principal des deux clients et consigner les limites éventuelles | 2 | Florent (web), Hilal (mobile) | F-1 | F2, tâche B4 de [`ACCESSIBILITY_AUDIT_TASK.md`](./ACCESSIBILITY_AUDIT_TASK.md) | Parcours principal vérifié dans deux langues ; captures ou tests des écrans concernés et défauts suivis |
| F11 | Mettre à jour la documentation technique : architecture, persistance, hooks, règles et échecs des workflows, ADR, fonctionnalités optionnelles et preuves | 3 | Soha (coordination), Eric et Ana (serveur) | F-1 | F3, F5, F8 | Les choix et leurs conséquences correspondent à l'implémentation réelle ; chaque critère optionnel renvoie à une preuve |

## 4. Bilan du projet et artefacts finaux de planification

| ID | Tâche | Pts | Responsable proposé | Période | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| F12 | Mettre à jour GitHub Projects : tâches réalisées, reportées, abandonnées, assignees, dépendances, échéances et avancement réel des sprints | 2 | Soha (Scrum Master), tous (confirmation) | F-1 à F-0 | Historique des sprints, PR et issues | Board et backlog finaux concordent avec les contributions et travaux réellement faits, sans masquer les tâches non terminées |
| F13 | Produire la chronologie des changements entre Plan, MVP et Final : décisions révisées, raisons, preuves, impacts et coûts | 3 | Eric (Product Owner), Soha | F-1 | F12, ADR et reviews de sprint | Tableau daté avec décision initiale, changement, observation déclenchante, conséquence et référence GitHub |
| F14 | Rédiger le post-mortem collectif : réussites, échecs, changements, preuves déterminantes, améliorations et enseignements des POC/expériences ratés | 3 | Soha (rédaction), contributions des cinq membres | F-1 à F-0 | F12, F13, bilans et preuves des features | Chaque membre apporte au moins un fait illustré ; difficultés et expériences ratées sont décrites sans embellissement |
| F15 | Préparer la défense individuelle : une décision architecturale significative par membre, besoin, alternatives, preuves, choix, compromis et résultats observés | 3 | Tous (un dossier par personne) | F-1 | F11, F13, questions architecturales du Plan | Chacun peut expliquer sa propre contribution et une alternative rejetée ; références vers ADR, commits, POC ou tests |

## 5. Présentation, démonstrations et solution de secours

| ID | Tâche | Pts | Responsable proposé | Période | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| F16 | Choisir un cas d'usage utile et préparer un workflow de démonstration avec un trigger, **au moins quatre nœuds de REAction**, des données transmises entre nœuds et un résultat observable | 5 | Eric et Ana (moteur), Florent (builder) | F-2 | F2, F3, moteur capable d'enchaîner 4+ REActions | Workflow sauvegardé, déclenché par un hook sans client ouvert, puis déroulé en direct ; il démontre au moins 4 REActions sans limite structurelle fixée à 4 |
| F17 | Construire le scénario de présentation : besoin utilisateur, architecture, arbitrages, démonstration web/mobile, six features sélectionnées, preuves et limites | 3 | Soha (coordination), tous (contenu) | F-1 | F6, F9, F11, F14, F16 | Support prêt ; chaque affirmation est reliée à une démonstration ou une preuve ; temps de parole réparti |
| F18 | Préparer un environnement de démo reproductible, comptes de test, données fictives, scénario de repli et vérifications pré-présentation | 3 | Ana (serveur), Florent (web), Hilal (mobile) | F-1 à F-0 | F4, F16 | Procédure de remise à zéro documentée ; aucun vrai secret affiché ; répétition complète sur l'environnement prévu |
| F19 | Enregistrer une vidéo de secours pour les démonstrations dépendant de services tiers peu fiables et vérifier sa lecture hors ligne | 2 | Hilal (captation), Eric (validation) | F-1 | F16, F18 | Vidéo datée avec étapes et résultat visible ; lecture locale testée ; ne remplace pas la démo en direct si celle-ci fonctionne |
| F20 | Répéter la présentation et la défense technique : répartition des rôles, questions difficiles, vérification des preuves en direct | 3 | Tous ; Soha anime | F-0 | F15, F17, F18, F19 | Répétition complète ; chaque membre sait lancer son scénario et expliquer une décision, ses limites et ses tests |

## 6. Dépendances importantes et priorités

1. **Issue #23 → ce plan** : vérifier que les tâches et la planification globale du projet sont alignées avant de figer les échéances.
2. **Fonctionnalités et intégration (F1–F6) → documentation et démo (F7–F11, F16)** : documenter le produit réel, pas une architecture seulement envisagée.
3. **Audit final (F9)** : appliquer les tâches D1 à D4 déjà détaillées dans [`ACCESSIBILITY_AUDIT_TASK.md`](./ACCESSIBILITY_AUDIT_TASK.md), sans les recréer dans ce fichier.
4. **Historique des sprints (F12–F13) → post-mortem (F14)** : conserver les écarts et leurs raisons, y compris les travaux non aboutis.
5. **Démo du workflow (F16) → environnement et vidéo (F18–F19) → répétition (F20)** : le plan de secours ne doit pas être créé à la dernière minute.

## 7. Definition of Done du rendu final

Le rendu final est prêt lorsque les preuves du produit complet et des features sélectionnées sont accessibles ; que `README.md`, [`HOWTOCONTRIBUTE.md`](../HOWTOCONTRIBUTE.md) et le rapport d'accessibilité correspondent au produit livré ; que le board final et le post-mortem racontent les faits ; et que l'équipe peut **démontrer en direct** un workflow avec au moins quatre REActions et défendre ses décisions. Les défauts non corrigés et limites restent explicitement documentés.

**À valider en planning :** dates exactes de Final, capacité disponible, estimations, responsables transverses, statut réel de l'issue #23 et tickets d'implémentation existants à lier à chaque ligne. Les noms et les points ci-dessus ne sont pas des affectations déjà approuvées.
