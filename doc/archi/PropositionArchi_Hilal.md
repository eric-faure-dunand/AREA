# Proposition d'architecture : client mobile (Hilal)

> **Statut : proposition.** Les choix de ce document doivent être confirmés par un POC pendant les Sprints 1 et 2, puis consignés dans un ADR (voir [PropositionArchi_Soha.md](PropositionArchi_Soha.md#2-décisions-darchitecture-dans-le-processus-scrum)).

## Question architecturale (membre 2)

> **Comment le client mobile connecte l'utilisateur via OIDC et relie ses services via OAuth2, alors que l'adresse du serveur est choisie par l'utilisateur, et comment il conserve la session de façon sécurisée ?**

Cette question correspond à l'une des pistes du sujet : *la façon dont les identités externes sont liées aux utilisateurs locaux, et le cycle de vie des credentials délégués*. Elle est vue ici du côté du client mobile, qui est ma partie.

## 1. Besoin

### 1.1 Ce que demande le sujet

| Exigence | Conséquence pour le mobile |
|---|---|
| Authentification locale **et** via un fournisseur OIDC | Le mobile doit proposer les deux, et revenir connecté après le passage par le fournisseur |
| OAuth2 pour agir au nom de l'utilisateur sur les services | Le mobile doit permettre de connecter un service (les calculs se basent sur le client le moins complet) |
| Les hooks tournent sans client ouvert | Les jetons des services doivent être sur le **serveur**, pas sur le téléphone |
| L'utilisateur configure l'adresse du serveur | Rien dans l'application ne peut dépendre d'une adresse fixe |
| Lien entre identités externes et utilisateurs, cycle de vie des credentials : **à documenter** | Ce document en fournit la partie mobile |

### 1.2 Contraintes propres au mobile

- **Pas de secret dans l'application.** Un APK se décompile : un `client_secret` qui y serait stocké est public.
- **Le retour après connexion se fait par un lien vers l'application** (deep link). Une autre application installée peut déclarer le même lien et tenter d'intercepter la réponse.
- **Le téléphone peut être perdu ou compromis.** Ce qui est stocké dessus doit être chiffré et révocable.
- **Le réseau est instable.** La session doit survivre à une coupure ou à un redémarrage.

## 2. Architecture du client mobile

### 2.1 Couches

| Couche | Rôle | Règle |
|---|---|---|
| Écrans | Affichage et interactions | Aucun appel réseau direct |
| État | Données affichées (utilisateur, workflows, historique), chargement, erreurs | Une seule source de vérité par donnée |
| Client API | Appels HTTP au serveur | **Généré depuis l'OpenAPI** : un changement du contrat casse la compilation au lieu de casser l'application |
| Stockage local | Adresse du serveur, langue (stockage simple) ; jetons de session (**stockage sécurisé**) | Aucune donnée métier stockée durablement sur le téléphone |

Toute la logique métier (validation des workflows, exécution, hooks) reste sur le serveur, comme le demande le sujet. Le mobile affiche et transmet.

### 2.2 Adresse du serveur

- Saisie par l'utilisateur, validée (format `http(s)://…`), puis testée par un appel au serveur avant d'être enregistrée.
- **Changer d'adresse déconnecte l'utilisateur** et efface les jetons : un jeton n'est valable que pour le serveur qui l'a émis.

## 3. Connexion OIDC depuis le mobile

### 3.1 Alternatives considérées

| Option | Principe | Avantages | Inconvénients |
|---|---|---|---|
| **A. OIDC fait par l'application** | L'application parle directement au fournisseur (SDK natif ou AppAuth), puis envoie le jeton d'identité au serveur | Expérience native | Configuration du fournisseur dans l'application ; deux implémentations (web et mobile) ; ne règle pas OAuth2 pour les services, dont les jetons doivent de toute façon être sur le serveur |
| **B. Flux piloté par le serveur** | L'application ouvre le **navigateur système** sur une adresse du serveur. Le serveur fait tout l'échange avec le fournisseur, puis renvoie vers l'application avec un **code à usage unique** | Le serveur garde le secret ; **un seul flux pour le web et le mobile** ; même mécanisme pour OIDC et OAuth2 ; aucune configuration du fournisseur dans l'application | Un aller-retour de plus ; le retour vers l'application doit être protégé (voir 3.3) |
| **C. WebView intégrée** | La page du fournisseur s'affiche dans l'application | Pas de changement d'application | **Rejetée** : Google bloque la connexion dans les WebViews, et l'application pourrait lire le mot de passe saisi ; contraire aux bonnes pratiques (RFC 8252) |

### 3.2 Décision proposée : option B

Déroulé :

1. L'application génère un `code_verifier` aléatoire et calcule son empreinte `code_challenge` (principe de **PKCE**).
2. Elle ouvre le navigateur système sur `<serveur>/auth/oidc/<fournisseur>/start?client=mobile&code_challenge=…`.
3. Le serveur redirige vers le fournisseur. L'utilisateur se connecte.
4. Le fournisseur renvoie vers le **serveur**, qui vérifie la réponse, retrouve ou crée l'utilisateur local (lien via la paire `(fournisseur, sub)` de la table `external_identities`), puis génère un **code à usage unique** valable 60 secondes.
5. Le serveur redirige vers l'application : `area://auth/callback?code=…`.
6. L'application échange ce code contre ses jetons de session en envoyant le `code_verifier`. Le serveur vérifie qu'il correspond au `code_challenge` de l'étape 2.

Pourquoi cette option :

- c'est le **serveur** qui est enregistré auprès du fournisseur : l'application n'a besoin que de l'adresse du serveur, ce qui respecte l'exigence d'adresse configurable ;
- le web utilise le même flux : seule la redirection finale change (page web au lieu de `area://`). Le serveur n'implémente le flux qu'une fois ;
- OIDC (« qui est l'utilisateur ») et OAuth2 (« ce que l'application peut faire ») passent par le même mécanisme côté mobile, mais restent séparés côté serveur, comme le demande le sujet.

### 3.3 Protéger le retour vers l'application

| Risque | Protection |
|---|---|
| Une autre application déclare le même lien `area://` et récupère le code | **PKCE** : sans le `code_verifier`, que seule l'application connaît, le code ne sert à rien |
| Le code est rejoué | Code à **usage unique**, valable 60 secondes |
| Une requête de connexion forgée (CSRF) | Paramètre `state` vérifié par le serveur entre l'étape 3 et l'étape 4 |

Les **Android App Links** (liens `https://` vérifiés) éviteraient le premier risque, mais ils exigent un nom de domaine fixe qui publie un fichier de vérification. C'est incompatible avec une adresse de serveur choisie par l'utilisateur. Le lien `area://` associé à PKCE est donc retenu.

## 4. Connexion d'un service (OAuth2) depuis le mobile

Le même principe est réutilisé, avec une différence : l'utilisateur est **déjà connecté**, mais le navigateur ne connaît pas sa session.

1. L'application appelle le serveur (requête authentifiée) : « je veux connecter le service X ».
2. Le serveur répond avec une adresse qui contient un **ticket à usage unique** lié à l'utilisateur.
3. L'application ouvre cette adresse dans le navigateur système. L'utilisateur autorise l'accès chez le service.
4. Le service renvoie vers le serveur, qui **chiffre et stocke** les jetons OAuth2, puis redirige vers `area://services/callback?status=ok`.
5. L'application rafraîchit la liste des services.

Les jetons OAuth2 des services **ne passent jamais par le téléphone**. Ils restent sur le serveur, où les hooks en ont besoin.

## 5. Session sur le téléphone

### 5.1 Où stocker le jeton

| Option | Décision |
|---|---|
| Préférences simples (stockage en clair) | **Rejetée** : lisible sur un téléphone rooté ou dans une sauvegarde |
| Stockage sécurisé adossé à l'**Android Keystore** | **Retenue** : chiffré par une clé que l'application ne peut pas exporter |
| Ne rien stocker (se reconnecter à chaque ouverture) | **Rejetée** : expérience trop pénible pour une application de suivi |

### 5.2 Quel jeton

| Option | Avantages | Inconvénients |
|---|---|---|
| Un seul jeton longue durée | Simple | Un jeton volé reste valable longtemps |
| **Jeton d'accès court (≈ 15 min) + jeton de rafraîchissement (≈ 30 jours) avec rotation** | Un jeton d'accès volé expire vite ; le jeton de rafraîchissement est révocable côté serveur, et sa réutilisation après rotation est détectée | Plus de logique côté client et serveur |

**Proposition : la deuxième option.** Le format exact des jetons est une décision du serveur, à valider avec la personne responsable du back.

### 5.3 Cycle de vie

| Événement | Comportement du mobile |
|---|---|
| Connexion réussie | Jetons enregistrés dans le stockage sécurisé |
| Jeton d'accès expiré (réponse 401) | Un seul rafraîchissement automatique, puis la requête est rejouée |
| Rafraîchissement refusé (expiré ou révoqué) | Jetons effacés, retour à l'écran de connexion avec un message |
| Déconnexion | Le serveur révoque le jeton de rafraîchissement ; le mobile efface tout |
| Changement d'adresse du serveur | Déconnexion (voir 2.2) |
| Suppression du compte | Le serveur révoque tout ; le mobile efface tout |
| Jeton d'un service révoqué chez le fournisseur | Le serveur marque le service « à reconnecter » ; le mobile l'affiche et propose de le reconnecter |

## 6. Preuves à produire

| Preuve | Ce qu'elle démontre | Quand |
|---|---|---|
| POC : navigateur système → faux serveur → retour `area://` → échange du code | Le flux de la section 3.2 fonctionne sur un émulateur Android | Sprint 1 |
| Test : échange du code avec un mauvais `code_verifier` → refusé | La protection PKCE fonctionne | Sprint 2 |
| Test : code utilisé deux fois → refusé | Le code est bien à usage unique | Sprint 2 |
| Vérification : le jeton n'apparaît pas en clair dans les données de l'application (`adb`) | Le stockage est bien sécurisé | Sprint 2 |
| Démonstration : connexion OIDC puis connexion d'un service OAuth2 depuis le mobile | Le flux complet fonctionne de bout en bout | Final |

Ces preuves sont rattachées aux tâches M7, M8 et M14 de [MOBILE_CLIENT_TASKS.md](../Orga/MOBILE_CLIENT_TASKS.md).

## 7. Compromis et conséquences

- **Le serveur porte la complexité** : il implémente le flux, le code à usage unique, PKCE et le ticket de connexion des services. En contrepartie, le web et le mobile partagent la même implémentation.
- **Le mobile dépend du serveur pour se connecter** : sans serveur joignable, aucune connexion n'est possible. C'est acceptable, puisque l'application ne sert à rien sans serveur.
- **Le schéma `area://` n'est pas vérifié par Android** : la sécurité repose sur PKCE et le code à usage unique, pas sur le lien lui-même.

## 8. Endpoints nécessaires côté serveur

| Endpoint (nom provisoire) | Rôle |
|---|---|
| `GET /auth/oidc/{fournisseur}/start` | Démarre la connexion OIDC (paramètres `client`, `code_challenge`) |
| `GET /auth/oidc/{fournisseur}/callback` | Retour du fournisseur, création du code à usage unique |
| `POST /auth/token` | Échange du code (+ `code_verifier`) ou du jeton de rafraîchissement contre des jetons |
| `POST /auth/logout` | Révocation du jeton de rafraîchissement |
| `POST /services/{id}/connect` | Renvoie l'adresse de connexion avec un ticket à usage unique |
| `GET /services/{id}/callback` | Retour du service, stockage chiffré des jetons OAuth2 |

À intégrer dans l'OpenAPI et à valider avec la personne responsable du back.

## 9. Risques et questions ouvertes

| Risque | Atténuation |
|---|---|
| Les fournisseurs (Google…) n'acceptent comme adresse de retour que `https://` ou `http://localhost`. Depuis un téléphone, `localhost` désigne le téléphone, pas le serveur | Pour tester et pour la démonstration, rendre le serveur joignable par une adresse `https://` publique (déploiement ou tunnel) enregistrée chez le fournisseur. À décider avec le responsable de Docker Compose (#42) |
| Selon la technologie mobile retenue, tester un lien `area://` peut demander un build de développement plutôt que l'application de test standard | À vérifier dans le POC du Sprint 1 |
| Le format des jetons dépend du serveur | Décision commune avec le back, consignée dans un ADR |
| Le flux est plus long à implémenter qu'une connexion directe | Planifié tôt (M8 au Sprint 2), puis réutilisé pour les services (M14) |
