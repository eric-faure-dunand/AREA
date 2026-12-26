# ADR-007 : Connexion locale et sessions AREA

- Statut : Acceptée pour U6 et U7, intégration U8 vérifiée sur la stack locale
- Date / Sprint : 23/12/2026, Sprint 2
- Auteur(s) : Ana

## Besoin

U6 ouvre une session après vérification des identifiants locaux. U7 prolonge
ou révoque la session. U8 protège les routes privées. Le web et le mobile
partagent le même cycle de vie, avec des transports adaptés à leurs clients.
Le retour OIDC doit pouvoir ouvrir le même type de session AREA.
[Tâches comptes et authentification](../../Backend/tasks/ACCOUNT_AUTH_TASKS.md)

## Alternatives considérées

- Un jeton longue durée simplifie l'échange, mais laisse davantage de temps
  pour réutiliser un jeton divulgué et complique la révocation immédiate.
- Des JWT d'accès entièrement autonomes épargnent une lecture en base par
  requête. Une signature valide continuerait toutefois de donner accès
  jusqu'à expiration après une déconnexion.
- Un identifiant de session opaque pour tous les accès simplifierait le
  format des jetons et permettrait une révocation en base. Il s'écarterait
  du Bearer JWT déjà décrit pour le mobile dans l'OpenAPI.
- Des jetons d'accès lisibles par JavaScript simplifieraient le partage du
  transport web et mobile. Les cookies HttpOnly répondent au besoin du web
  de garder les jetons hors de portée du JavaScript. Ils exigent une
  protection explicite contre le CSRF.

Pour U7, une période de grâce après rotation limiterait les déconnexions
dues à deux requêtes simultanées. Elle permettrait aussi de réutiliser
un jeton déjà consommé. La révocation stricte reste retenue. Les clients
doivent partager le rafraîchissement en cours.

Limiter la déconnexion au JWT d'accès laisserait une session renouvelable
après l'expiration du JWT. Rafraîchir d'abord la session créerait des
jetons inutiles. Le jeton de rafraîchissement valide peut donc servir
directement à révoquer la session.

## Preuves

L'OpenAPI décrit déjà le login, le rafraîchissement et la déconnexion.
L'ADR-001 fixe Drizzle et PostgreSQL. L'ADR-002 fixe une origine unique pour
le web. La proposition de Hilal décrit le stockage sécurisé sur le mobile
et le couple accès court et rafraîchissement avec rotation.
[OpenAPI](../../../project/backend/openapi.yaml)
· [ADR-001](ADR-001-drizzle-persistence.md)
· [ADR-002](ADR-002-decomposition-en-conteneurs.md)
· [Proposition de Hilal](../proposals/PropositionArchi_Hilal.md#5-session-sur-le-téléphone)

Références de sécurité consultées le 23/12/2026.
[RFC 8725, validation JWT](https://www.rfc-editor.org/rfc/rfc8725.html)
· [RFC 9700, rotation et rejeu](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2)
· [OWASP, protection CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

## Décision

### Connexion locale

Réutiliser `PasswordService.verify()` pour Argon2id et `DatabaseService`
pour l'accès PostgreSQL. Après `trim`, reconnaître le format email selon
les règles de validation utilisées à l'inscription. Si le format correspond,
chercher uniquement par email en minuscules. Sinon, chercher par username
exact, avec sa casse. Le mot de passe est transmis sans transformation.

Un username qui ressemble à un email ne permet donc pas de se connecter
par username, même si aucun compte ne possède cet email. Le titulaire peut
utiliser l'email de son compte. U4 autorise actuellement ce type de username.
Un éventuel changement de validation à l'inscription devra traiter
séparément les comptes existants.

`POST /api/auth/login` reçoit `{ identifier, password }`. Les codes et les
corps d'erreur suivent l'OpenAPI.

| Statut | Code                    | Cas                                                                                         |
| -----: | ----------------------- | ------------------------------------------------------------------------------------------- |
|    400 | `VALIDATION_ERROR`      | Corps invalide, y compris JSON malformé.                                                    |
|    401 | `INVALID_CREDENTIALS`   | Compte inconnu, compte sans mot de passe local ou mauvais mot de passe, avec le même corps. |
|    403 | `ACCOUNT_NOT_CONFIRMED` | Mot de passe local correct et compte non confirmé.                                          |
|    500 | `INTERNAL_ERROR`        | Échec technique, avec un corps générique.                                                   |

Pour un identifiant inconnu ou un compte sans mot de passe local, appeler
`PasswordService.verify()` avec un hash Argon2id factice valide, calculé à
l'avance avec les mêmes paramètres que les hashes locaux. Le résultat de
cette vérification ne permet jamais d'ouvrir une session. Ces deux cas
retournent le même `401 INVALID_CREDENTIALS` qu'un mauvais mot de passe.
Ce calcul réduit l'écart de temps de traitement lié à Argon2id, sans
garantir des temps identiques de bout en bout.

L'état de confirmation est vérifié après le mot de passe. Aucun hash,
mot de passe, jeton, ni détail interne ne doit apparaître dans les erreurs
ou les journaux. Les réponses contenant des jetons ne doivent pas être
mises en cache.

### Cycle de vie

- Le JWT d'accès dure **15 minutes au maximum**, bornées par l'échéance de
  la session. Il identifie l'utilisateur et sa session sans embarquer
  d'email ni d'identité externe. Sa signature et ses claims sont vérifiés
  selon une politique AREA dédiée.
- Le jeton de rafraîchissement est opaque et aléatoire. Seule son empreinte
  est persistée dans PostgreSQL. La session expire **30 jours après sa
  création**. La rotation ne repousse pas cette échéance.
- U7 consomme l'empreinte courante et enregistre la suivante dans une
  transaction atomique. Il conserve les empreintes consommées nécessaires
  pour attribuer un rejeu à la bonne session jusqu'à son échéance.
  Un rejeu révoque cette session, y compris le jeton de rafraîchissement
  qui lui a succédé. Un jeton inconnu n'identifie aucune session à révoquer.
- U8 vérifie l'état de la session sur chaque accès privé. Une session
  expirée, révoquée ou supprimée rend immédiatement inutilisable son JWT
  pour les nouvelles requêtes, même si sa signature et son expiration
  restent valides. Une indisponibilité de la base doit fermer l'accès.
  Les sessions appartiennent au compte AREA et devront disparaître avec lui.

### Transport web et mobile

Le web reçoit `200 { user }` et des cookies HttpOnly sur l'origine de
l'application, sans jeton dans le JSON. Les cookies sont limités à l'hôte
et protégés par `Secure` en production. `SameSite` complète la protection
CSRF. La portée du cookie de rafraîchissement doit couvrir les routes de
rafraîchissement et de déconnexion.

Le mobile reçoit `200 { user, tokens }` avec `X-Area-Client: mobile`,
conserve les jetons dans le stockage sécurisé du téléphone et présente le
JWT d'accès en Bearer. Le mode mobile ne pose aucun cookie de session et
n'utilise aucun cookie comme preuve d'authentification.

Une protection CSRF explicite couvre la connexion web et les mutations qui
utilisent ou émettent des cookies de session, dont le rafraîchissement
et la déconnexion. Le serveur applique cette protection selon le
transport et les preuves effectivement utilisées. `X-Area-Client` indique
le format souhaité et ne dispense jamais du contrôle. Une requête
combinant le mode mobile et des cookies de session doit être refusée.
Les requêtes navigateur vers le mode mobile restent soumises à la
politique d'origine. Le contrôle doit être testé avec un en-tête mobile
forgé et sur le login avant même l'émission d'un cookie.

### Politique HTTP du login

Le login web exige un en-tête `Origin` égal à l'origine canonique
configurée dans `WEB_ORIGIN`. Une valeur absente, `null` ou différente
est refusée, même pour un premier login. Une requête en mode mobile
qui fournit `Origin`, `Referer` ou un en-tête Fetch Metadata est soumise
au même contrôle. Le mobile natif peut appeler sans ces en-têtes.
Aucun en-tête de mode ne dispense une requête navigateur du contrôle.
Le refus d'origine retourne `403 CSRF_ORIGIN_DENIED` avant la
vérification des identifiants.

Le login accepte le cookie éventuel d'une session web précédente pour
permettre une nouvelle connexion. Il refuse un en-tête `Authorization`,
une valeur de `X-Area-Client` autre que `mobile` ou une requête mobile
avec un cookie de session, avec `400 VALIDATION_ERROR`.

Les deux cookies web sont `HttpOnly`, `SameSite=Lax`, sans attribut
`Domain` et `Secure` en production. `area_session` a le chemin `/api`
et la durée de vie du JWT. `area_refresh` a le chemin `/api/auth` pour
couvrir `/token` et `/logout`, avec une durée de 30 jours à l'émission.
L'échéance absolue en base reste la référence. Les réponses de session
portent `Cache-Control: no-store`.

### Rafraîchissement et déconnexion (U7)

Les deux routes reprennent le contrôle d'origine du login avant toute
mutation, y compris si un navigateur présente `X-Area-Client: mobile`.
Les réponses de session utilisent `Cache-Control: no-store`.

- Le web appelle `POST /api/auth/token` sans corps. Le serveur lit
  `area_refresh` et renvoie `200 { user }` avec les deux cookies renouvelés.
  Le cookie de rafraîchissement ne couvre que la durée restante jusqu'à
  l'échéance initiale. Un JWT d'accès expiré ne bloque pas la rotation.
- Le mobile envoie `X-Area-Client: mobile` et `{ refreshToken }`, sans
  Bearer ni cookie. Il reçoit `200 { user, tokens }` sans cookie.
- Un jeton inconnu, expiré, révoqué ou rejoué donne
  `401 SESSION_EXPIRED`. En cas de rejeu, la transaction valide la
  révocation avant que le serveur renvoie le refus. Une erreur de
  signature ou d'écriture annule la rotation.
- Si `iat` et `exp` coïncident après conversion en secondes entières,
  le serveur refuse la rotation avec `401 SESSION_EXPIRED`. Il annule
  la consommation et l'insertion des empreintes sans modifier l'échéance.
  Les erreurs techniques restent des `500 INTERNAL_ERROR`.

`POST /api/auth/logout` révoque uniquement la session identifiée par un
JWT d'accès valide ou par le jeton de rafraîchissement courant d'une
session active. Cette seconde preuve suffit même si le JWT a expiré.
Elle ne sert ici qu'à la révocation. Le serveur ne crée aucun jeton.
Le succès renvoie `204` sans corps et efface les deux cookies web sur
leurs chemins d'origine. Le mobile efface ses jetons locaux.

- Web : envoyer un POST sans corps ni `Authorization`, avec les cookies
  disponibles parmi `area_session` et `area_refresh`. Le serveur vérifie
  l'origine et efface les deux cookies uniquement après révocation.
- Mobile : envoyer `X-Area-Client: mobile`, sans cookie, avec
  `Authorization: Bearer <accessToken>` seul, un corps JSON
  `{ refreshToken }` seul ou les deux. Si le JWT a expiré, le jeton
  de rafraîchissement courant permet encore la déconnexion.

Lorsque plusieurs preuves sont présentes, vérifier leur cohérence avant
toute révocation. Le compte et la session doivent correspondre. Un JWT
expiré ne suffit jamais à lui seul. Si le serveur utilise ses identifiants
pour vérifier la cohérence, il doit d'abord contrôler la signature et
les autres claims. Un conflit ou l'absence de preuve valide donne
`401 UNAUTHENTICATED` sans révoquer de session. Les transports mixtes
sont refusés avec `400 VALIDATION_ERROR`.

Si la demande contient un JWT et un jeton de rafraîchissement, ce dernier
doit être le jeton courant de la session. Un jeton inconnu ou déjà consommé
entraîne un refus `401 UNAUTHENTICATED`, même si le JWT est valide et
désigne la même session. La session reste active. Après une rotation,
le client peut utiliser le JWT seul ou présenter le nouveau jeton de
rafraîchissement.

### Concurrence entre rotation et déconnexion

Les deux opérations verrouillent la même ligne de `sessions` et relisent
l'état de la session et des empreintes sous ce verrou. L'ordre des
transactions validées détermine le résultat.

- Si la déconnexion passe en premier, la rotation constate la révocation
  et renvoie `401 SESSION_EXPIRED`. Aucun nouveau jeton n'est émis.
- Si la rotation passe en premier, la déconnexion peut encore révoquer
  la même session avec un JWT valide ou la nouvelle preuve de
  rafraîchissement. Le jeton précédent, désormais consommé, ne suffit
  plus à lui seul pour se déconnecter. Avec cette seule preuve, la
  déconnexion renvoie `401 UNAUTHENTICATED`. Le rejeu sur `/token`
  reste soumis à la révocation stricte.
- Deux rotations du même jeton donnent au plus un succès. La seconde
  détecte le rejeu et révoque la session. Le successeur est alors
  inutilisable même si sa réponse arrive après le refus.

### Protection des routes privées (U8)

Le garde global exige une session active par défaut. Les routes publiques
sont marquées `@Public()`. `@SessionRevocation()` délègue la vérification
des preuves de déconnexion à U7. Le garde utilise la vérification stricte
du JWT, puis contrôle `sub`, `sid`, la révocation et l'échéance de la
session en base. `@CurrentSession()` transmet l'identité vérifiée au
contrôleur. L'autorisation sur chaque ressource relève de son domaine.

`GET /api/me` renvoie directement `CurrentUserDto` avec
`Cache-Control: no-store`. Le cookie `area_session` ou le Bearer suffit,
sans `Origin` ni en-tête de mode. Un refresh seul ne donne pas accès au
profil. Les réponses `400`, `401` et `500` sont décrites dans l'OpenAPI.

### Compatibilité avec OIDC

Séparer la preuve d'identité de l'émission de session AREA. U9 vérifie
l'identité du fournisseur et U10 applique les règles de liaison. U11 peut
ensuite réutiliser le même émetteur de session pour le compte AREA résolu.
Le retour web utilise la redirection et les cookies sécurisés. Le mobile
échange un code à usage unique lié à PKCE. Le jeton d'identité OIDC et le
JWT d'accès AREA ont des politiques de validation distinctes.

## Compromis et conséquences

La révocation immédiate ajoute une lecture PostgreSQL aux accès privés.
Conserver l'historique des empreintes jusqu'à l'expiration permet de
traiter le rejeu, avec du stockage et un nettoyage à prévoir. Deux
rafraîchissements concurrents légitimes peuvent être pris pour un rejeu.
Les clients devront mutualiser les rafraîchissements en cours, notamment
lorsque plusieurs requêtes échouent simultanément, et se coordonner côté
web entre onglets ou gérer la perte de session.

### Ajustements de contrat à préparer

- `/api/auth/login` : préciser les deux formes du succès et l'émission
  des cookies pour le web. Documenter la règle de sélection par identifiant,
  le rejet des transports mixtes et ajouter `CSRF_ORIGIN_DENIED` aux
  réponses 403. La spécification actuelle ne décrit que
  `ACCOUNT_NOT_CONFIRMED` pour ce statut.
- `/api/auth/token` : rendre le corps facultatif au niveau de la route,
  préciser la condition par transport et documenter les deux réponses
  `200` et les cookies. Le client web accepte tout succès HTTP.
- `/api/auth/logout` : ajouter la preuve de rafraîchissement aux options
  actuelles `sessionCookie` et `bearer`, préciser le cas du JWT expiré,
  la cohérence des preuves et l'effacement des cookies. Décrire l'en-tête
  `X-Area-Client` et le corps JSON facultatif `{ refreshToken }` pour M7.
- Pour les deux routes, documenter `403 CSRF_ORIGIN_DENIED` et le refus
  des transports mixtes. Les clients doivent mutualiser les rotations
  simultanées, y compris entre onglets pour le web.
- Web : préserver la réponse `{ user }` et le transport même origine.
  Le client génère ses types depuis l'OpenAPI serveur et partage le
  rafraîchissement en cours dans un même onglet. La coordination entre
  onglets reste à traiter.
- Mobile : M7 devra transmettre l'en-tête de mode, lire `tokens`, les
  placer en stockage sécurisé et gérer la rotation. Le support Bearer
  existe déjà dans le client API. Coordonner ce raccordement avec Hilal.

Le garde contrôle l'origine des mutations privées utilisant les cookies.
Les tests vérifient le refus d'un en-tête mobile forgé. La nécessité
d'un jeton CSRF complémentaire reste à évaluer.
Le nettoyage des empreintes reste à définir. Le générateur OpenAPI
backend annoncé par le dépôt n'est pas disponible dans cette branche.
L'OpenAPI et les types générés sont conservés dans ce lot.

Avant une exposition publique, proposer une limitation à deux niveaux :
un plafond par IP au point d'entrée de chaque transport, puis un délai
progressif côté serveur par identifiant normalisé, appliqué aussi aux
identifiants inconnus. Le plafond protège le coût Argon2id, et le délai
freine les tentatives distribuées sur le même compte. Éviter les
verrouillages permanents et traiter les IP de proxy uniquement depuis
les intermédiaires de confiance. Les seuils, le budget global de
vérifications et un éventuel `429` à documenter restent à valider.
[OWASP, limitation des tentatives](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#login-throttling)

## Résultat observé

Les tests HTTP du login couvrent les deux transports, les attributs des
cookies, les erreurs expurgées et le refus CSRF avec un en-tête mobile
forgé. Le test PostgreSQL vérifie que les deux réponses déclenchent une
émission réelle et que le JWT mobile désigne la session dont l'empreinte
est persistée.

Les 24 et 26/12/2026, `sh test/testLoginStack.sh` a vérifié la rotation et
la révocation U7 sur PostgreSQL 16 avec les images Docker du serveur et
du web. Chromium a renouvelé puis supprimé les deux cookies HTTPS. Le
test HTTP mobile a confirmé le refus du rejeu et la révocation avec un
JWT expiré accompagné du refresh courant.

Le 26/12/2026, la même stack a confirmé le refus sans preuve des deux
routes privées implémentées, `GET /api/me` et `POST /api/auth/logout`.
Après rechargement, Chromium a restauré le profil. Après retrait du
cookie d'accès, le client web a reçu `401` sur `/api/me`, renouvelé
les cookies via `/api/auth/token` et relancé `/api/me` avec succès.
Le Bearer mobile a permis de lire le profil. Le JWT encore valide a
été refusé après déconnexion ou rejeu, tandis qu'une autre session du
compte restait active. [Résultats et limites](../../../project/backend/README.md#protection-des-routes-privées-et-profil-u8)
