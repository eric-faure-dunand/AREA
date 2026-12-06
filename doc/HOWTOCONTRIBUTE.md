# Comment contribuer

Ce document décrit le workflow à suivre pour ajouter une feature au projet : gestion des branches, format des commits et règles de pull request.

## Sommaire

1. [Vue d'ensemble](#vue-densemble)
2. [Branches](#branches)
3. [Ajouter une feature](#ajouter-une-feature)
4. [Convention de commit](#convention-de-commit)
5. [Pull request](#pull-request)
6. [Checklist avant d'ouvrir une PR](#checklist-avant-douvrir-une-pr)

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

## Checklist avant d'ouvrir une PR

- [ ] La branche est partie de `dev` et est à jour avec celle-ci.
- [ ] Les commits respectent la convention `add` / `change` / `remove`.
- [ ] Le code respecte les [standards de code](quality/CODING_STANDARDS.md) ; le lint et le formatage passent.
- [ ] Le code ajouté est documenté.
- [ ] Des tests unitaires couvrent la section ajoutée.
- [ ] Des tests fonctionnels sont ajoutés pour l'issue.
- [ ] Tous les tests passent.
- [ ] La PR cible la bonne branche (`dev` ou `prod`) et le bon nombre de reviewers est assigné.
- [ ] Je me suis assigné la PR (**Assignees** → *assign yourself*).
- [ ] Le projet **`ActionREAction`** est sélectionné dans **Projects**.
- [ ] La **milestone** de l'issue en cours est sélectionnée.
