## Description

<!-- Ce que fait la PR et pourquoi. Lier l'issue : « Closes #… ». -->

## Comment tester

<!-- Commandes ou étapes pour vérifier le changement. -->

## Écarts justifiés

<!-- Règle des standards non respectée volontairement, et pourquoi (sinon : « Aucun »). -->

---

## Checklist de l'auteur

- [ ] La branche part de `dev` et est à jour ([HOWTOCONTRIBUTE.md](https://github.com/eric-faure-dunand/AREA/blob/dev/doc/HOWTOCONTRIBUTE.md)).
- [ ] Les commits suivent la convention `add` / `change` / `remove`.
- [ ] Des tests unitaires et fonctionnels couvrent la partie ajoutée, succès et échec (TEST-1, TEST-2).
- [ ] Le lint, le formatage, les tests et le build passent en local.
- [ ] La documentation (et l'OpenAPI si une route change) est à jour.
- [ ] Assignee, projet `ActionREAction` et milestone sont renseignés.

## Checklist de relecture

Règles détaillées dans [CODING_STANDARDS.md](https://github.com/eric-faure-dunand/AREA/blob/dev/doc/quality/CODING_STANDARDS.md). Chaque point refusé est commenté avec l'identifiant de la règle. Toute relecture, même une approbation, laisse un **commentaire de synthèse** qui cite les règles vérifiées ([procédure](https://github.com/eric-faure-dunand/AREA/blob/dev/doc/HOWTOCONTRIBUTE.md#relecture)).

**Conventions**

- [ ] Identifiants en anglais, commentaires en français, aucun texte affiché écrit en dur (LANG-1 à LANG-3).
- [ ] Nommage des fichiers, du code, des tables et des routes respecté (NOM-1 à NOM-23).

**Clean code**

- [ ] Fonctions courtes à responsabilité unique ; les avertissements de taille sont justifiés (CC-1, CC-2).
- [ ] Pas de `any`, `@ts-ignore` ni assertion `as` sans justification (CC-4, CC-5).
- [ ] Pas de code mort, de `console.log`, de valeur magique ni de duplication (CC-6 à CC-8).
- [ ] Les erreurs sont traitées ; les commentaires expliquent le pourquoi (CC-9, CC-10).

**Architecture**

- [ ] Serveur : controller sans logique métier, logique dans les services, modules reliés par leurs exports (ARCH-1 à ARCH-9).
- [ ] Clients : appels API uniquement via le client généré, aucune logique métier, catalogue lu depuis le serveur (ARCH-20 à ARCH-24).
- [ ] Aucun type généré modifié à la main (ARCH-30, ARCH-31).

**Sécurité**

- [ ] Aucun secret dans le code ; aucun jeton, mot de passe ni donnée personnelle dans les logs (SEC-1, SEC-2).
- [ ] Entrées validées par un DTO, requêtes paramétrées, aucune évaluation de code ni HTML injecté (SEC-3 à SEC-6).
- [ ] Routes privées protégées, jetons tiers chiffrés, erreurs sans détails internes, jeton mobile en stockage sécurisé (SEC-7 à SEC-10).

**Tests**

- [ ] Les tests couvrent un succès et un échec, sans dépendre d'un service tiers réel (TEST-1 à TEST-4).
