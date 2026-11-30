# CI (intégration continue)

Ce document décrit les CI prévues pour le projet : ce qu'elles vérifient, quand elles passent au vert, et leur effet sur les pull requests.

> **État : à mettre en place.** Il n'existe pour l'instant qu'un squelette commenté, [Build.yml](../../.github/workflows/Build.yml) (déclenché sur les PR, quelle que soit la branche cible). Les autres workflows déjà en place (notifications Discord, mirroring) sont décrits dans [Workflows.md](Workflows.md).

## Sommaire

1. [Vue d'ensemble](#vue-densemble)
2. [CI de lancement](#ci-de-lancement)
3. [CI de test](#ci-de-test)
4. [Règle de merge](#règle-de-merge)
5. [Reste à faire](#reste-à-faire)

## Vue d'ensemble

| CI | Ce qu'elle vérifie | Passe au vert si | État |
| -- | ------------------ | ---------------- | ---- |
| **CI de lancement** | Les 3 livrables démarrent correctement via leur Docker | Les 3 livrables se lancent **sans erreur** | À faire |
| **CI de test** | Les tests unitaires et fonctionnels des 3 livrables | **Tous** les tests passent **sans erreur** | À faire |

Les deux CI s'exécutent sur les pull requests (voir [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#pull-request)).

## CI de lancement

**Objectif :** s'assurer que le projet démarre toujours, quelle que soit la modification apportée.

- Lance les **3 livrables** via leur **Docker**.
- Passe au **vert** si les 3 livrables se lancent **sans erreur**.
- Passe au **rouge** dès qu'un des 3 livrables échoue au démarrage.

## CI de test

**Objectif :** s'assurer qu'aucune modification ne casse le comportement existant.

- Lance les **tests unitaires** et les **tests fonctionnels** de **chacun des 3 livrables**.
- Passe au **vert** uniquement si **tous** les tests passent **sans erreur**.
- Un seul test en échec, sur n'importe quel livrable, suffit à faire passer la CI au **rouge**.

Les tests exécutés sont ceux exigés dans chaque PR : voir [HOWTOCONTRIBUTE.md](../HOWTOCONTRIBUTE.md#pull-request).

## Règle de merge

> **Une PR ne peut pas être mergée si les CI ne passent pas.**

Cela s'applique aux PR vers `dev` comme vers `prod`. Cette règle vient **en plus** des reviews obligatoires (1 reviewer pour `dev`, 2 pour `prod`) : une PR approuvée mais dont une CI est au rouge reste bloquée.

## Reste à faire

- [ ] Écrire la CI de lancement (build et démarrage des 3 livrables via Docker).
- [ ] Écrire la CI de test (tests unitaires et fonctionnels des 3 livrables).
- [ ] Activer le workflow dans [Build.yml](../../.github/workflows/Build.yml) (actuellement entièrement commenté).
- [ ] Rendre les deux CI **obligatoires** sur `dev` et `prod` (règle de protection de branche, *required status checks*) pour bloquer le merge si elles échouent.
