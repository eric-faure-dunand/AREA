# Plan des tâches : comptes et authentification

## 1. Périmètre

Ce que le sujet demande :

- créer un compte et le **confirmer** ;
- s'authentifier **localement** (identifiant + mot de passe) ;
- s'authentifier via un **fournisseur d'identité externe en OIDC** ;
- **documenter** la façon dont les identités externes sont liées aux utilisateurs locaux.

Hors de ce document :

| Sujet | Où c'est traité |
|---|---|
| Autorisations OAuth2 des services (GitHub, Google, Instagram…) | #33 ([SERVICE_SUBSCRIPTION_TASKS.md](SERVICE_SUBSCRIPTION_TASKS.md)) |
| Écrans mobiles d'inscription et de connexion | M6 à M8 de [MOBILE_CLIENT_TASKS.md](MOBILE_CLIENT_TASKS.md) |
| Flux OIDC côté mobile (retour dans l'application, PKCE, stockage du jeton) | [PropositionArchi_Hilal.md](../archi/PropositionArchi_Hilal.md) |
| Traduction des écrans et de l'email de confirmation | L9 à L11 de [ACCESSIBILITY_I18N_TASKS.md](ACCESSIBILITY_I18N_TASKS.md) |
| Durcissement (blocage après échecs, double authentification…) | Feature SEC-AUTH, **non retenue** ([FEATURE_SELECTION.md](../FEATURE_SELECTION.md)) |
| Mot de passe oublié | Non demandé par le sujet ; à ajouter seulement si le temps le permet |

Les tâches ne dépendent pas de la technologie serveur retenue.

## 2. Décisions à valider en Sprint 0

| Sujet | Proposition | Justification |
|---|---|---|
| Fournisseur OIDC | **Google** | Le projet Google est déjà nécessaire pour Gmail et Calendar (#3) ; les membres ont tous un compte |
| Stockage du mot de passe | Hachage **Argon2id** | Algorithme recommandé pour les mots de passe ; le mot de passe n'est jamais stocké ni journalisé |
| Confirmation du compte | Lien envoyé par email, avec un jeton **à usage unique** valable **24 h** ; possibilité de le renvoyer | Prouve que l'adresse appartient à l'utilisateur |
| Compte non confirmé | Connexion refusée avec un message qui propose de renvoyer le lien | Seuls les comptes confirmés utilisent le produit |
| Message d'erreur de connexion | Toujours « identifiant ou mot de passe incorrect » | Ne révèle pas si un compte existe |
| Session | Jeton d'accès court et jeton de rafraîchissement avec rotation, révocable | Détaillé dans [PropositionArchi_Hilal.md](../archi/PropositionArchi_Hilal.md#5-session-sur-le-téléphone) ; même mécanisme pour le web et le mobile |
| Email en développement | Boîte de réception de test locale dans Docker Compose (par exemple Mailpit) | Tester la confirmation sans envoyer de vrais emails |

La décision sur la [connexion locale et les sessions](../../architecture/decisions/ADR-007-local-login-sessions.md) précise le contrat commun au web et au mobile.

## 3. Lien entre identités externes et utilisateurs locaux

C'est le point que le sujet demande de documenter. Une identité externe est identifiée par le couple **(fournisseur, `sub`)**, où `sub` est l'identifiant stable que renvoie le fournisseur. Ce couple est **unique** en base (table `external_identities`). Un utilisateur local peut avoir plusieurs identités externes.

| Situation à la connexion OIDC | Comportement |
|---|---|
| Le couple (fournisseur, `sub`) est déjà lié à un utilisateur | Connexion de cet utilisateur |
| Couple inconnu, et aucun compte local n'a cet email | Création d'un utilisateur local **sans mot de passe**, confirmé d'office si le fournisseur garantit l'email (`email_verified`), puis liaison |
| Couple inconnu, mais un compte local a déjà cet email | **Pas de liaison automatique.** Message : « un compte existe avec cet email, connecte-toi avec ton mot de passe pour lier ton compte Google ». Évite qu'un compte externe prenne le contrôle d'un compte local |
| Utilisateur connecté qui ajoute un fournisseur depuis ses paramètres | Liaison du couple à son compte, sauf s'il est déjà lié à un autre utilisateur (refus) |
| Utilisateur qui retire un fournisseur | Autorisé seulement s'il lui reste un autre moyen de connexion (mot de passe ou autre fournisseur) |
| Suppression du compte | Toutes ses identités externes sont supprimées |

L'identité OIDC dit **qui est l'utilisateur**. Elle ne donne **aucun accès** à ses données Gmail ou Calendar : ces autorisations passent par le flux OAuth2 de #33 et sont stockées séparément.

## 4. Tâches

Estimations en story points (Fibonacci). « Mobile » renvoie aux tâches déjà comptées dans le plan du client mobile.

### A. Cadrage (Sprints 0 et 1)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| U1 | Valider en sprint planning les décisions (section 2) et les règles de liaison (section 3) | 1 | Hilal | 0 | #2 | Sections 2 et 3 validées par l'équipe |
| U2 | Créer le client OIDC chez Google (adresses de retour du serveur), secrets hors du dépôt | 2 | Eric | 1 | U1 | Une connexion de test chez Google renvoie vers le serveur ; aucun secret dans le dépôt |

### B. Comptes locaux (Sprints 1 et 2)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| U3 | Tables `users` (email et identifiant uniques, hash du mot de passe facultatif, confirmé) et `external_identities` (unique `(fournisseur, sub)`) | 2 | Ana | 1 | Choix de la persistance | Migration commitée ; un doublon d'email ou de `(fournisseur, sub)` est refusé par la base |
| U4 | Inscription locale : validation des champs, hachage Argon2id, compte non confirmé | 3 | Ana | 1 | U3 | Le mot de passe n'apparaît ni en base ni dans les logs ; un email déjà pris renvoie une erreur décrite dans l'OpenAPI |
| U5 | Confirmation par email : jeton à usage unique valable 24 h, renvoi du lien, boîte de test dans Docker Compose | 3 | Ana | 1 | U4 | Un lien utilisé deux fois ou expiré est refusé ; l'email est visible dans la boîte de test |
| U6 | Connexion locale : refus si non confirmé, message générique, émission des jetons de session | 3 | Ana | 2 | U4, U5 | Un mauvais mot de passe et un compte inexistant renvoient le même message |
| U7 | Rafraîchissement avec rotation et déconnexion (révocation du jeton de rafraîchissement) | 3 | Ana | 2 | U6 | Un jeton de rafraîchissement déjà utilisé est refusé ; après déconnexion, il ne fonctionne plus |
| U8 | Protection des routes : toute route privée exige un jeton valide ; réponse 401 décrite dans l'OpenAPI | 2 | Ana | 2 | U6 | Un test appelle chaque route privée sans jeton et obtient 401 |

### C. OIDC (Sprint 2)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| U9 | Flux OIDC côté serveur : démarrage (`state`, `nonce`, PKCE), retour, vérification du jeton d'identité (signature, émetteur, audience, `nonce`, expiration) | 5 | Eric | 2 | U2, U3 | Un jeton d'identité falsifié ou un `state` invalide est refusé |
| U10 | Liaison des identités selon les règles de la section 3 | 3 | Ana | 2 | U9 | Chaque ligne du tableau de la section 3 a un test |
| U11 | Retour vers le client après OIDC : redirection pour le web ; code à usage unique et PKCE pour le mobile | 3 | Eric | 2 | U9 | Le web et le mobile (M8) se connectent avec Google |

### D. Client web (Sprint 2)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| U12 | Écrans web : inscription, « confirme ton compte », connexion, bouton « Se connecter avec Google », déconnexion | 3 | Florent | 2 | U5, U6, U11 | Le parcours complet fonctionne depuis le web |

Côté mobile : M6 (inscription), M7 (connexion locale), M8 (OIDC).

### E. Final

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| U13 | Paramètres du compte (web) : lier et retirer un fournisseur | 2 | Soha | Final | U10 | Les règles « ajout » et « retrait » de la section 3 sont visibles dans l'interface |
| U14 | Suppression du compte : identités externes, sessions et connexions aux services supprimées | 2 | Ana | Final | U7, U10, C16 (#33) | Après suppression, plus aucune donnée de l'utilisateur en base |
| U15 | Tests des chemins de succès et d'échec : mauvais mot de passe, compte non confirmé, lien expiré, `state` ou `nonce` invalide, jeton d'identité falsifié, jeton de rafraîchissement réutilisé | 3 | Soha | Final | U6 à U11 | Chaque cas a un test qui tourne en CI |
| U16 | Documenter le lien entre identités externes et utilisateurs locaux (section 3) et le cycle de la session dans la documentation technique | 2 | Hilal | Final | U10, U15 | Chaque règle renvoie au test qui la démontre |
| U17 | Préparer la démonstration : compte Google de démo, boîte mail de démo, vidéo de secours | 1 | Hilal | Final | U12 | Inscription, confirmation et connexion Google répétées avant la soutenance |

**Total : 43 points** (cadrage 3, comptes locaux 16, OIDC 11, web 3, final 10).

### Répartition

| Membre | Points |
|---|---|
| Eric | 10 |
| Ana | 21 |
| Soha | 5 |
| Hilal | 4 |
| Florent | 3 |

Les écrans mobiles (M6 à M8, 11 points pour Hilal) sont comptés dans [MOBILE_CLIENT_TASKS.md](MOBILE_CLIENT_TASKS.md).

## 5. Risques

| Risque | Atténuation |
|---|---|
| Google n'accepte comme adresse de retour que `https://` ou `http://localhost` | Serveur joignable en `https://` pour la démonstration (voir [PropositionArchi_Hilal.md](../archi/PropositionArchi_Hilal.md#9-risques-et-questions-ouvertes)) |
| Les emails de confirmation partent dans les spams ou ne partent pas pendant la démonstration | Boîte de test locale (U5) ; vidéo de secours (U17) |
| Prise de contrôle d'un compte local par une identité externe avec le même email | Pas de liaison automatique (section 3) |
| Le client OIDC (#32) et les autorisations Google (#33) sont configurés dans le même projet Google | U2 et C3 sont réalisées par la même personne (Eric) |
