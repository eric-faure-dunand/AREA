# ADR-002 : décomposition du produit en conteneurs

- Statut : Acceptée pour le MVP
- Date / Sprint : 15/12/2026, milestone MVP
- Auteur(s) : Florent
- Issue : [#131](https://github.com/eric-faure-dunand/AREA/issues/131)

## Besoin

Le sujet demande qu'une seule commande Docker Compose construise et lance tout le
produit : le serveur et le client web joignables en local, et une application
Android installable produite par la stack. La décomposition est une décision du
groupe. Elle doit garder les clients séparés du serveur et laisser le client web
sous une CSP stricte (`connect-src 'self'`).

```mermaid
flowchart LR
  navigateur((Navigateur)) -- "8081 : pages, /api/, /about.json, /client.apk" --> client_web
  telephone((Téléphone)) -- "8080 : API" --> server
  client_web -- "relais /api/ et /about.json" --> server
  client_mobile -- "dépose client.apk" --> apk[(volume apk)]
  apk -- "lecture seule" --> client_web
```

## Alternatives considérées

- **Le serveur sert aussi les fichiers du web** : un conteneur de moins, mais le
  serveur et le client web ne se déploient plus séparément, ce que le sujet
  déconseille.
- **Web et serveur sur deux origines, avec CORS** : pas de proxy, mais il faut
  ouvrir CORS sur le serveur et autoriser une seconde origine dans la CSP du web.
- **APK construit sur la machine de chaque membre** : pas d'image Android de
  8 Go, mais le résultat dépend des outils installés et n'est pas reproductible.

## Preuves

Les preuves de la stack lancée sont rassemblées dans
[C7.md](../../RNCP/C7.md) : fichier valide, page servie, relais de `/api/` vers
le serveur, APK servi depuis le volume, conteneur web non-root. La construction
de l'APK est décrite dans la PR
[#188](https://github.com/eric-faure-dunand/AREA/pull/188).

## Décision

Trois services dans [docker-compose.yml](../../../docker-compose.yml) :

- `server` : l'API NestJS, publiée sur le port 8080 de l'hôte ;
- `client_mobile` : construit l'APK, le dépose dans le volume `apk`, puis
  s'arrête ;
- `client_web` : nginx sert le build web sur le port 8081, relaie `/api/` et
  `/about.json` vers `server`, et sert `/client.apk` depuis le volume `apk`,
  monté en lecture seule.

`client_web` démarre après la fin réussie de `client_mobile`
(`service_completed_successfully`).

## Compromis et conséquences

Le premier lancement construit l'APK : environ 6 minutes et 8 Go d'image. Le
navigateur ne parle qu'à une seule origine : aucun CORS à ouvrir, et le cookie de
session reste sur cette origine. Le téléphone appelle directement le port du
serveur. La base PostgreSQL ([#111](https://github.com/eric-faure-dunand/AREA/issues/111))
s'ajoutera comme quatrième service, sans port publié. Les ports 8080 et 8081 ont
été choisis faute de décision écrite.

## Résultat observé

`docker compose config -q` valide le fichier. Avec
`docker compose up -d --build --no-deps server client_web` et un fichier déposé
dans le volume `apk`, `/health` répond `{"status":"ok"}` sur le port 8080, la
page web et `/client.apk` sont servis sur le port 8081, et `/api/` atteint le
serveur NestJS.
