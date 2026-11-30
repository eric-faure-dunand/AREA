# Question architecturale du membre 5 (5 sur 5) : Florent

## 1. Objectif

Le membre 5 identifie au moins une question technique importante qu'il va étudier ou à laquelle il va contribuer, et la formule par écrit. Elle prépare sa défense individuelle (besoin, alternatives, preuves, décision, compromis, résultat observé).

## 2. Choix de la question

Florent est sur le client web et porte SEC-CRYPTO (chiffrement au repos des jetons). Dans le plan, il écrit aussi la documentation d'authentification (TD-8, TD-9) et celle du client web (TD-11).

Piste retenue parmi celles du sujet : **le lien entre identités externes (OIDC) et utilisateurs locaux, et le cycle de vie des credentials délégués (OAuth 2.0)**. Le sujet dit que ces deux points relèvent de la conception des données et de la sécurité et qu'ils doivent être documentés. Elle se relie directement à SEC-CRYPTO, dont il est responsable.

## 3. Question principale

> **Comment lier une identité externe (OIDC) à un utilisateur local, et comment gérer le cycle de vie des credentials OAuth 2.0 délégués (obtention, stockage chiffré, rafraîchissement, révocation, suppression) pour que les hooks agissent sans client ouvert sans jamais exposer de jeton ?**

### Pourquoi elle est importante

- Le sujet distingue deux questions : OIDC dit **qui est l'utilisateur**, OAuth 2.0 dit **ce que l'application peut faire en son nom**. Un même fournisseur peut participer aux deux flux, ce qui est une source de confusion à lever dans le modèle.
- Les hooks doivent fonctionner sans client ouvert : les jetons doivent donc être stockés et rafraîchis côté serveur.
- Un jeton expiré ou révoqué ne doit pas casser le produit en silence.
- Elle conditionne SEC-CRYPTO (jetons chiffrés, clé hors dépôt, rotation, aucun jeton dans les journaux).

### Sous-questions à investiguer

1. **Liaison d'identité** : sur quelle clé lier une identité externe à un compte local (couple fournisseur + identifiant `sub`, pas l'e-mail seul) ? Que faire si l'e-mail d'un compte local existe déjà ? Un compte local peut-il avoir plusieurs identités externes ?
2. **Un compte créé par OIDC** a-t-il un mot de passe local ? Comment gérer la suppression de la dernière méthode de connexion ?
3. **Séparation des flux** : un même fournisseur sert à se connecter (OIDC) et à accorder l'accès (OAuth 2.0). Garde-t-on deux enregistrements distincts ?
4. **Cycle de vie des jetons** : quand rafraîchir ; que se passe-t-il si le rafraîchissement échoue (workflow en pause, connexion marquée « à reconnecter ») ; comment révoquer à la déconnexion d'un service ou à la suppression du compte.
5. **Stockage** : format du jeton chiffré (version de clé, nonce), accès par un point unique, gestion de la clé de chiffrement et de sa rotation.
6. **Mobile et web** : où se passent les redirections, et quelles données les clients ont-ils le droit de voir (jamais les jetons tiers) ?

## 4. Alternatives à comparer

| Sujet | Option | À vérifier |
|---|---|---|
| Liaison d'identité | A. Clé `(fournisseur, sub)` dans une table dédiée | Unicité, plusieurs identités par compte |
| | B. Liaison par e-mail | Risque de prise de contrôle d'un compte si l'e-mail n'est pas vérifié par le fournisseur |
| Stockage des jetons | C. Chiffrement applicatif (chiffrement authentifié) dans la base | Clé hors dépôt et hors base ; rotation ; détection d'altération |
| | D. Jetons en clair, base protégée seulement par les droits d'accès | Un dump de base révèle les jetons : contredit SEC-CRYPTO |
| | E. Coffre de secrets externe | Un service de plus à déployer ; coût en temps pour un projet scolaire |
| Rafraîchissement | F. Rafraîchissement à la demande avant chaque appel | Simple, mais concurrence entre appels simultanés |
| | G. Rafraîchissement planifié en avance | Plus de composants, moins d'échecs en cours d'exécution |

Les alternatives rejetées le seront **pour ce projet** (contraintes du sujet et de l'équipe), pas déclarées mauvaises en général.

## 5. Preuves à produire (PoC)

| PoC | Scénario | Critère de réussite |
|---|---|---|
| A1 | Connexion OIDC avec un fournisseur de test, création du lien `(fournisseur, sub)` | Le même `sub` retrouve le même compte ; un doublon est refusé |
| A2 | Connexion OIDC avec un e-mail déjà utilisé par un compte local | Comportement documenté et appliqué de façon cohérente |
| A3 | Obtention d'un jeton OAuth 2.0 pour un service tiers, avec test d'un `state` invalide | Le retour non sollicité est rejeté |
| A4 | Stockage chiffré d'un jeton, lecture du dump de base, modification d'un octet | Le dump ne montre que du chiffré ; l'altération est détectée |
| A5 | Jeton expiré, puis rafraîchissement ; rafraîchissement refusé par le fournisseur | Rafraîchi ou workflow en pause avec connexion marquée « à reconnecter » |
| A6 | Révocation d'un service puis suppression de compte | Aucun jeton restant en base |
| A7 | Exécution complète d'une AREA, recherche de jetons dans les journaux | Aucun jeton, en clair ou chiffré |

Le code d'exploration est commité et sert de preuve. Les résultats, y compris les échecs, sont conservés pour l'ADR et le post-mortem.

## 6. Défense individuelle prévue

Plan du récit que Florent devra tenir à la fin (à compléter avec les résultats réels) :

| Rubrique | Contenu |
|---|---|
| **Besoin** | Hooks autonomes avec accès délégué, sans exposer de jeton, et liaison fiable entre identités externes et comptes locaux |
| **Alternatives** | Options A à G ci-dessus |
| **Preuves** | PoC A1 à A7, avec liens vers le code et les résultats |
| **Décision** | _À écrire après les PoC_ |
| **Compromis** | _À écrire (complexité, gestion de la clé, comportement en cas d'échec de rafraîchissement)_ |
| **Résultat observé** | _À écrire après le MVP_ |

Il doit aussi pouvoir dire à quoi ressemblerait le produit sous une option rejetée (critère d'ENG-ADR).

## 7. Question secondaire (optionnelle)

> **Quelle forme donner au builder de workflows (canvas, liste d'étapes, assistant à formulaire) pour qu'elle soit justifiée et accessible au clavier et au lecteur d'écran ?**

Lien avec ses tâches : TD-11, client web, WCAG AA. Cette question est déjà comparée dans `FRONTEND_CANDIDATES.md` (prototypes canvas et liste d'étapes). À garder seulement si la charge le permet.

## 8. Liens avec le plan

| Élément | Référence |
|---|---|
| Documentation de la liaison d'identités | TD-8 → [ACCOUNT_AUTH_TASKS.md](../../Orga/ACCOUNT_AUTH_TASKS.md) |
| Documentation du cycle de vie des jetons | TD-9 → [ACCOUNT_AUTH_TASKS.md](../../Orga/ACCOUNT_AUTH_TASKS.md) |
| Chiffrement des jetons, rotation, preuve de sécurité | SC-1 à SC-10 (SEC-CRYPTO), note de preuve SC-9 |
| ADR correspondant | À créer, dans [doc/archi/decisions/](doc/archi/decisions) (alimente ENG-ADR) |
| Sauvegardes contenant des jetons | SB-6 (SYS-BACKUP) |
