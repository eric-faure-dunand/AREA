# Comment contribuer

Ce document décrit le workflow à suivre pour ajouter une feature au projet : gestion des branches, format des commits et règles de pull request.

## Sommaire

1. [Vue d'ensemble](#vue-densemble)
2. [Branches](#branches)
3. [Ajouter une feature](#ajouter-une-feature)
4. [Convention de commit](#convention-de-commit)
5. [Pull request](#pull-request)
6. [Relecture](#relecture)
7. [Checklist avant d'ouvrir une PR](#checklist-avant-douvrir-une-pr)

## Vue d'ensemble

```text
feature/issue ──PR (1 reviewer)──▶ dev ──PR (2 reviewers)──▶ prod
```

| Étape | Source | Destination | Reviewers requis |
| ----- | ------ | ----------- | ---------------- |
| 1     | branche de feature | `dev`  | 1 |
| 2     | `dev`              | `prod` | 2 |

## Branches

| Branche | Rôle |
| ------- | ---- |
| `prod`  | Code stable, livrable. Branche principale du dépôt. |
| `dev`   | Branche d'intégration. Toutes les features partent d'ici et y reviennent. |
| `<n°-issue>-<titre-court>` | Branche de travail liée à une issue (ex. `46-lister-les-taches-howtocontribute`). |

> Ne jamais travailler directement sur `dev` ou `prod`.

## Ajouter une feature

1. **Créer une branche à partir de `dev`.**
   ```bash
   git checkout dev
   git pull
   git checkout -b <n°-issue>-<titre-court>
   ```
2. **Développer** en suivant la [convention de commit](#convention-de-commit) ci-dessous.
3. **Ajouter la documentation et les tests** (fonctionnels et unitaires) liés à l'issue : voir [Pull request](#pull-request).
4. **Merger vers `dev`** via une pull request (1 reviewer).
5. **Merger vers `prod`** via une pull request (2 reviewers), **une fois la section de l'issue complétée**.

## Convention de commit

Chaque message de commit commence par un verbe d'action, en minuscules et à l'impératif, suivi d'une description courte :

| Préfixe    | Utilisation                                  | Exemple |
| ---------- | -------------------------------------------- | ------- |
| `add ...`    | Ajout d'une fonctionnalité, d'un fichier, d'un test | `add user login endpoint` |
| `change ...` | Modification d'un comportement ou d'un code existant | `change token expiration to 24h` |
| `remove ...` | Suppression de code, de fichier ou de fonctionnalité | `remove unused config file` |

Bonnes pratiques :

- un commit = un changement logique ;
- message court et explicite, sans point final ;
- pas de messages génériques du type `fix`, `update` ou `wip`.

## Pull request

Règles **obligatoires** pour toute PR :

- **Le code respecte les [standards de code](quality/CODING_STANDARDS.md)** : conventions, clean code, architecture et sécurité. Les relecteurs les vérifient avec la checklist du modèle de PR.
- **Le code doit être documenté.**
- **Chaque issue doit s'accompagner de tests** : des tests **fonctionnels** et des tests **unitaires**, ajoutés dans la même PR.
- **Nombre de reviewers requis :**
  - PR vers `dev` : **1 reviewer** ;
  - PR vers `prod` : **2 reviewers**.
- **Refus automatique :** si une PR ne contient pas de test unitaire sur la section ajoutée, elle **doit être refusée**.

### Renseigner la PR sur GitHub

Lors de la création de la PR, les champs de la barre latérale doivent être remplis :

| Champ | Valeur à renseigner |
| ----- | ------------------- |
| **Assignees** | Celui qui développe la feature ouvre la PR et s'en occupe : cliquer sur **assign yourself** (« assign urself »). |
| **Projects** | Choisir **`ActionREAction`**, le GitHub Project dédié au projet. |
| **Milestone** | Choisir la milestone dédiée : celle de l'issue en cours. |

## Relecture

Chaque contribution est **relue par un autre membre avant d'être intégrée**, et la relecture laisse une **trace écrite et argumentée** dans GitHub ([#168](https://github.com/eric-faure-dunand/AREA/issues/168)). Elle analyse la contribution par rapport aux [standards de code](quality/CODING_STANDARDS.md) : conventions, clean code, architecture et sécurité.

### Qui relit

- **Jamais l'auteur** : GitHub n'accepte pas l'approbation de sa propre PR.
- **Relecture croisée client / serveur** : quand c'est possible, au moins un relecteur vient de l'autre partie du projet (un membre client relit une PR serveur, et inversement). Le but est que chacun connaisse aussi le code qu'il n'écrit pas.
- L'auteur demande le relecteur dans le champ **Reviewers** de la PR.

### Délai

Le relecteur répond **sous 48 h** après la demande. Passé ce délai, l'auteur demande un autre relecteur et prévient le premier.

### Ce que doit contenir une relecture

Une relecture n'est **jamais une approbation vide**. Qu'elle approuve ou demande des changements, elle contient :

1. **Un commentaire de synthèse** (le champ de texte de la relecture GitHub), qui dit ce qui a été vérifié et **cite les règles** des standards concernées ;
2. **un commentaire sur la ligne concernée** pour chaque point non respecté, qui cite l'identifiant de la règle et explique le problème ;
3. **une décision** : *Approve* si chaque point est respecté ou si l'écart est justifié dans la PR, *Request changes* sinon.

Exemple de commentaire de synthèse :

```text
Vérifié : nommage (NOM-1 à NOM-6) OK, controller sans logique (ARCH-3) OK,
DTO sur toutes les entrées (SEC-3) OK, tests succès et échec (TEST-2) OK.
À corriger : SEC-2, le jeton apparaît dans le log de connect() (voir commentaire ligne 42).
```

La checklist de relecture du [modèle de PR](../.github/pull_request_template.md) sert de guide ; la synthèse en reprend les points vérifiés.

L'auteur répond à chaque commentaire (correction ou explication) avant de redemander une relecture.

### Relectures automatiques

Une relecture automatique (par exemple Copilot) peut **aider**, mais elle **ne remplace jamais** la relecture d'un membre et **ne compte pas** comme preuve de relecture.

### Réglages GitHub

| Règle de branche | État | Effet |
|---|---|---|
| 1 approbation sur `dev`, 2 sur `prod` | **En place** | Pas de merge sans relecture |
| Pas de push direct, pas de suppression ni de réécriture d'historique sur `dev` et `prod` | **En place** | Toute contribution passe par une PR |
| *Dismiss stale pull request approvals when new commits are pushed* | **À activer** sur `dev` et `prod` | Un nouveau push annule l'approbation : le relecteur doit revoir les changements |
| *Require status checks to pass* (lint, tests, build) | **À activer** quand la CI existera ([#159](https://github.com/eric-faure-dunand/AREA/issues/159) à [#162](https://github.com/eric-faure-dunand/AREA/issues/162)) | Une PR dont la CI échoue ne peut pas être mergée |

Ces réglages se font dans les *rulesets* du dépôt (Settings → Rules), par un administrateur.

### Traces de relecture

Les relectures restent dans GitHub, sur chaque PR (onglets *Conversation* et *Files changed*). À **chaque jalon** (MVP, puis Final), le Scrum Master ajoute au fichier `doc/quality/REVIEW_LOG.md` un tableau des PR du jalon :

| PR | Auteur | Relecteur(s) | Règles citées | Lien vers un commentaire significatif |
|---|---|---|---|---|

Ce journal sert de preuve de relecture (RNCP, compétence C14) et de base pour la défense individuelle. Le premier tableau est rempli à la fin du Sprint 3.

**Constat de départ (10/12/2026) :** les PR mergées jusqu'ici (par exemple #176 à #179) ont surtout été approuvées sans commentaire. Ces règles s'appliquent à partir de maintenant ; les PR passées ne sont pas reprises.

## Checklist avant d'ouvrir une PR

- [ ] La branche est partie de `dev` et est à jour avec celle-ci.
- [ ] Les commits respectent la convention `add` / `change` / `remove`.
- [ ] Le code respecte les [standards de code](quality/CODING_STANDARDS.md) ; le lint et le formatage passent.
- [ ] Le code ajouté est documenté.
- [ ] Des tests unitaires couvrent la section ajoutée.
- [ ] Des tests fonctionnels sont ajoutés pour l'issue.
- [ ] Tous les tests passent.
- [ ] La PR cible la bonne branche (`dev` ou `prod`) et le bon nombre de reviewers est assigné, dont un de l'autre partie (client / serveur) quand c'est possible.
- [ ] Je me suis assigné la PR (**Assignees** → *assign yourself*).
- [ ] Le projet **`ActionREAction`** est sélectionné dans **Projects**.
- [ ] La **milestone** de l'issue en cours est sélectionnée.
