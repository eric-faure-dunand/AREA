# ADR-007 : Connexion locale et sessions AREA

- Statut : Acceptée pour U6, vérification à l'intégration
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
  le rejet des transports mixtes et la réponse de refus CSRF une fois
  son code fixé.
- `/api/auth/token` : rendre le corps facultatif pour le mode web.
  Florent envoie déjà un POST sans corps. Le refresh doit être requis
  dans le corps en mode mobile. Documenter les réponses de rotation.
- `/api/auth/logout` et U8 : préciser l'effacement des cookies et le
  résultat après révocation, ainsi que les erreurs liées au CSRF.
- Web : préserver la réponse `{ user }` et le transport même origine.
  Aligner le client sur le mécanisme CSRF retenu et régénérer les types
  depuis le contrat serveur en coordination avec Florent.
- Mobile : M7 devra transmettre l'en-tête de mode, lire `tokens`, les
  placer en stockage sécurisé et gérer la rotation. Le support Bearer
  existe déjà dans le client API. Coordonner ce raccordement avec Hilal.

Le mécanisme CSRF exact (contrôle strict d'origine et éventuel jeton
dédié), le code HTTP et le code d'erreur associés, les noms et attributs
détaillés des cookies, la bibliothèque JWT et la gestion des clés restent
à préciser avant le raccordement HTTP. La politique de limitation des
tentatives et le nettoyage des empreintes restent également à définir.
L'OpenAPI et les types générés évolueront via les outils du dépôt.

## Résultat observé

Le lot est documentaire. Les comportements de session restent à vérifier
dans les lots applicatifs. Les tests devront notamment couvrir l'égalité
des deux erreurs d'identifiants, les deux transports, le refus CSRF malgré
un en-tête mobile, la concurrence de rotation, le rejeu et l'usage d'un JWT
après révocation.
