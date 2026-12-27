# CI (intégration continue)

Ce document décrit les CI prévues pour le projet : ce qu'elles vérifient, quand elles passent au vert, et leur effet sur les pull requests.

> **État : écrite, pas encore obligatoire.** La CI commune est dans [Build.yml](../../.github/workflows/Build.yml). Il reste à la rendre bloquante sur `dev` et `prod` ([Reste à faire](#reste-à-faire)).

## Sommaire

1. [Vue d'ensemble](#vue-densemble)
2. [CI de lancement](#ci-de-lancement)
3. [CI de test](#ci-de-test)
4. [Règle de merge](#règle-de-merge)
5. [Reste à faire](#reste-à-faire)

## Vue d'ensemble

| Workflow | Quand | Ce qu'il vérifie |
| -- | -- | -- |
| **CI** ([Build.yml](../../.github/workflows/Build.yml)) | Chaque PR, et chaque push sur `dev` et `prod` | CI de test et CI de lancement ci-dessous |
| **Web client** ([web.yml](../../.github/workflows/web.yml)) | Si le web ou l'OpenAPI change | Types générés à jour, tests navigateur avec axe, conteneur web |
| **Mobile client** ([mobile.yml](../../.github/workflows/mobile.yml)) | Si le mobile ou l'OpenAPI change | Types générés à jour, vérifications du mobile, construction de l'APK |

La CI commune se termine par un job nommé **`CI`**, vert seulement si tous les autres le sont. C'est le seul à rendre obligatoire : il s'exécute sur toutes les PR. Un workflow limité à certains dossiers ne le peut pas, car GitHub attendrait indéfiniment son résultat sur les PR qui ne le déclenchent pas.

## CI de lancement

**Objectif :** s'assurer que le projet démarre toujours, quelle que soit la modification apportée.

Chaque script construit les images et vérifie le comportement des conteneurs lancés. Il se lance aussi en local.

| Script | Ce qui est lancé |
| -- | -- |
| [project/database/test/testContainer.sh](../../project/database/test/testContainer.sh) | La base seule |
| [project/backend/test/testContainer.sh](../../project/backend/test/testContainer.sh) | Le serveur seul |
| [project/backend/test/testConfirmationMailpit.sh](../../project/backend/test/testConfirmationMailpit.sh) | Serveur, base et boîte mail : inscription et confirmation |
| [test/testStack.sh](../../test/testStack.sh) | Base, migrations et serveur avec Docker Compose |
| [test/testLoginStack.sh](../../test/testLoginStack.sh) | Serveur et web avec Docker Compose : connexion dans un navigateur |

L'APK n'est construit que par `mobile.yml` : le build prend environ 10 minutes et ne dépend que du mobile.

## CI de test

**Objectif :** s'assurer qu'aucune modification ne casse le comportement existant.

- Pour le serveur, le web et le mobile : lint, formatage, types, tests unitaires, puis build s'il existe.
- Pour le serveur : tests d'intégration sur PostgreSQL 16 ([testPostgres.sh](../../project/backend/test/db/testPostgres.sh)).
- Un échec n'arrête pas les autres vérifications : la PR montre tous les problèmes en une fois.
- Les tests du mobile ont 30 secondes par test au lieu de 5 : le premier test d'un fichier inclut la compilation, trop lente sur une machine de CI au démarrage.

Les tests exécutés sont ceux exigés dans chaque PR : voir [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#pull-request).

## Règle de merge

> **Une PR ne peut pas être mergée si les CI ne passent pas.**

Cela s'applique aux PR vers `dev` comme vers `prod`. Cette règle vient **en plus** des reviews obligatoires (1 reviewer pour `dev`, 2 pour `prod`) : une PR approuvée mais dont une CI est au rouge reste bloquée.

## Reste à faire

- [ ] Rendre le check **`CI`** obligatoire sur `dev` et `prod` (*Require status checks to pass*), par un administrateur du dépôt.
- [ ] Vérifier sur une PR volontairement cassée que l'échec est visible ([#162](https://github.com/eric-faure-dunand/AREA/issues/162)).
