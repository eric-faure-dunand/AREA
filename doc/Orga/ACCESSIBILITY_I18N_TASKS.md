# Plan des tâches : accessibilité et langues

Issue #41. Ce document liste les tâches pour que **les deux clients** (web et mobile) atteignent le niveau **WCAG AA** et soient utilisables en **2 langues** sur tout le parcours principal.

## 1. Périmètre

Ce que le sujet demande :

- les deux clients respectent le niveau **AA** de WCAG ;
- les deux clients sont utilisables dans **au moins 2 langues**, sur tout le parcours principal, **de l'inscription à la création d'une AREA**.

Ce document couvre la **mise en œuvre**. Le contrôle et le rapport sont ailleurs :

| Sujet | Où c'est traité |
|---|---|
| Outils d'audit, audits MVP et Final, registre des constats, rapport | #48 (`ACCESSIBILITY_AUDIT_TASK.md`) |
| Écrans du client mobile | #39 (`MOBILE_CLIENT_TASKS.md`) |

Parcours principal concerné : inscription et confirmation → connexion (locale et OIDC) → services et abonnement OAuth2 → création d'une AREA (web) → liste et activation des workflows → historique. Sur mobile s'ajoute la configuration de l'adresse du serveur.

## 2. Décisions à prendre en Sprint 0

| Sujet | Proposition | Justification |
|---|---|---|
| Langues | **Français** et **anglais** | Langues parlées par toute l'équipe et par les évaluateurs |
| Langue par défaut | Langue du navigateur ou du téléphone, sinon anglais ; choix manuel possible et conservé | L'utilisateur n'a rien à régler, mais garde le contrôle |
| Version de WCAG | Fixée avec #48 (tâche A1) | Une seule décision pour les deux documents |
| Textes venant du serveur | Le serveur renvoie des **codes** (erreurs, statuts) ; les clients les traduisent | Les deux clients affichent le même message, et le serveur ne gère pas la langue de l'interface |

## 3. Tâches

Estimations en story points (Fibonacci). Les tâches web et mobile sont séparées pour que chaque responsable soit clair.

### A. Fondations (Sprints 0 et 1)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| L1 | Valider les décisions de la section 2 et les consigner | 1 | Hilal | 0 | #2 (périmètre du produit) | Décisions écrites et validées en sprint planning |
| L2 | Mettre en place la traduction sur le **web** : bibliothèque, fichiers FR et EN, sélecteur de langue, attribut `lang` de la page mis à jour | 3 | Florent | 1 | L1, projet web initialisé | Changer de langue traduit tout l'écran sans recharger ; le choix est conservé |
| L3 | Mettre en place la traduction sur le **mobile** : bibliothèque, fichiers FR et EN, langue du téléphone par défaut, choix manuel | 3 | Hilal | 1 | L1, M1 (#39) | Changer la langue du téléphone change la langue de l'application |
| L4 | Convention de nommage des clés de traduction commune aux deux clients, et test qui échoue si une clé manque dans une langue | 2 | Hilal | 1 | L2, L3 | Une clé ajoutée en FR seulement fait échouer la CI |
| L5 | Palette et typographie accessibles communes : contraste ≥ 4.5:1 pour le texte, ≥ 3:1 pour les composants, tailles de police minimales | 2 | Florent | 1 | L1 | Chaque couleur de la palette est vérifiée avec un outil de contraste ; résultat noté dans le document |
| L6 | Composants de base accessibles sur le **web** : boutons, champs avec étiquette, messages d'erreur annoncés, focus visible, navigation au clavier, zoom à 200 % | 3 | Florent | 1 | L2, L5 | Un formulaire de test se remplit entièrement au clavier ; les erreurs sont lues par un lecteur d'écran |
| L7 | Composants de base accessibles sur le **mobile** : étiquettes pour le lecteur d'écran, zones tactiles ≥ 48dp, police système agrandie respectée, erreurs annoncées | 3 | Hilal | 1 | L3, L5 | Un formulaire de test est utilisable avec TalkBack ; aucun texte coupé avec la police agrandie |
| L8 | Codes d'erreur et de statut renvoyés par le serveur, documentés dans l'OpenAPI | 2 | Eric | 1 | OpenAPI servie | Chaque réponse d'erreur de l'OpenAPI a un code stable ; aucun message à afficher n'est écrit par le serveur |

### B. Parcours principal (Sprints 2 et 3, MVP)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| L9 | Inscription, confirmation et connexion **web** traduites et accessibles | 2 | Florent | 2 | L6, L8 | Écrans complets en FR et EN, utilisables au clavier |
| L10 | Inscription, confirmation et connexion **mobile** traduites et accessibles | 2 | Hilal | 2 | L7, L8, M6 à M8 (#39) | Écrans complets en FR et EN, utilisables avec TalkBack |
| L11 | Email de confirmation de compte envoyé dans la langue de l'utilisateur | 2 | Eric | 2 | L1, envoi d'email côté serveur | Un compte créé en anglais reçoit l'email en anglais |
| L12 | Builder **web** utilisable sans souris : ajouter, ordonner et configurer les nœuds au clavier, avec une alternative si le builder est un canvas | 5 | Florent | 3 | L6, builder web | Une AREA complète se crée au clavier seul, en FR et en EN |
| L13 | Liste des workflows et historique traduits et accessibles sur les **deux** clients, dates et heures au format de la langue | 3 | Hilal | 3 | L9, L10, M9 à M11 (#39) | Statuts annoncés par le lecteur d'écran ; dates au format local |

### C. Final

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| L14 | Catalogue des services traduit : noms et descriptions des Services, Actions, REActions et paramètres disponibles dans les 2 langues dans l'endpoint de découverte | 3 | Eric | Final | L8, endpoint de découverte | Le même service s'affiche en FR et en EN sur les deux clients |
| L15 | Écrans services et abonnement OAuth2 traduits et accessibles sur les **deux** clients | 2 | Florent | Final | L14, M14 (#39) | Le parcours d'abonnement est complet en FR et EN, au clavier et avec TalkBack |
| L16 | Corriger les écarts d'accessibilité relevés par les audits de #48 (web et mobile) | 3 | Hilal | Final | #48 (C3) | Chaque constat bloquant a une correction et un nouveau contrôle |
| L17 | Relecture finale des traductions : textes coupés, termes incohérents entre web et mobile, traductions manquantes | 2 | Ana | Final | L13, L15 | Un glossaire FR/EN commun est commité et aucune clé ne manque |
| L18 | Vérifier le parcours complet, de l'inscription à la création d'une AREA, dans les 2 langues, sur les deux clients | 2 | Hilal | Final | L16, L17 | Parcours démontré en direct dans les deux langues |

**Total : 45 points** (fondations 19, parcours principal 14, final 12).

### Répartition

| Membre | Points |
|---|---|
| Hilal | 19 |
| Florent | 17 |
| Eric | 7 |
| Ana | 2 |
| Soha | (porte #48) |

## 4. Risques

| Risque | Atténuation |
|---|---|
| Des textes sont écrits en dur au lieu de passer par la traduction | Test de L4 en CI ; vérification à chaque sprint par #48 (B4) |
| Le builder en canvas est difficile à utiliser au clavier | L12 prévoit une alternative (liste d'étapes ou formulaire) dès la conception |
| Le catalogue des services n'est disponible qu'en anglais | L14 met les traductions côté serveur, dans l'endpoint de découverte |
| Le point « création d'une AREA sur mobile » reste ambigu (voir #39, section 5) | Décision à prendre avec le local manager ; si elle est exigée, ajouter une tâche mobile équivalente à L12 |
