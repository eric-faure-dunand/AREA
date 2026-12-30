# Contribution du membre 4 : Soha Larbi

| | |
|---|---|
| Membre | Soha Larbi, GitHub [AyoSoja](https://github.com/AyoSoja) |
| Rôle | Scrum Master |
| Issue | [#172](https://github.com/eric-faure-dunand/AREA/issues/172) |
| Compétence RNCP | C14 : preuves de relecture (section 6), reprises dans [C14.md](../../RNCP/C14.md#preuve-2--relectures-faites-par-le-membre-4) |
| État au | 16/12/2026, fin du Sprint 3 (MVP) |

Ce document sert de support à l'explication orale de ma contribution. Les liens permettent de vérifier chaque point dans l'historique. L'historique **appuie** l'explication, il ne la remplace pas : pour chaque contribution, j'explique d'abord **le problème, ce que j'ai décidé et pourquoi**.

## 1. En bref

| Domaine | Ce que j'ai fait | Preuve principale |
|---|---|---|
| Méthode | Choix et justification de Scrum, sprints d'une semaine calés sur les jalons | [METHOD.md](../METHOD.md), PR [#59](https://github.com/eric-faure-dunand/AREA/pull/59) |
| **Pilotage : périmètre du MVP** | Questions posées au local manager sur les 5 points que le sujet ne tranchait pas, réponses notées et décision par issue | [MVP_SCOPE.md](../MVP_SCOPE.md), PR [#176](https://github.com/eric-faure-dunand/AREA/pull/176) et [#179](https://github.com/eric-faure-dunand/AREA/pull/179) |
| Pilotage : écart au plan | État des lieux du plan du Milestone 1 et analyse de chaque changement | [MVP_PLAN_REVIEW.md](../MVP_PLAN_REVIEW.md), PR [#209](https://github.com/eric-faure-dunand/AREA/pull/209) |
| Pilotage : features du MVP | Choix des features à avancer et des critères observables | [MVP_FEATURES.md](../../features/MVP_FEATURES.md), PR [#178](https://github.com/eric-faure-dunand/AREA/pull/178) et [#183](https://github.com/eric-faure-dunand/AREA/pull/183) |
| **Qualité : standards** | Standards de code avec des règles identifiées (NOM, ARCH, SEC, TEST…) | [CODING_STANDARDS.md](../../quality/CODING_STANDARDS.md), PR [#178](https://github.com/eric-faure-dunand/AREA/pull/178) |
| **Qualité : relecture** | Procédure de relecture, checklist du modèle de PR, règle « pas d'approbation vide » | [HOWTOCONTRIBUTE.md, section Relecture](../../HOWTOCONTRIBUTE.md#relecture), [modèle de PR](../../../.github/pull_request_template.md), PR [#180](https://github.com/eric-faure-dunand/AREA/pull/180) |
| Architecture | Composants, interactions et style d'architecture (monolithe modulaire) | [ARCHITECTURE.md](../../architecture/ARCHITECTURE.md), [C7.md](../../RNCP/C7.md), PR [#205](https://github.com/eric-faure-dunand/AREA/pull/205) |
| Spécification et tests | Workflow du MVP, liste des comportements à tester, contrat OpenAPI | [Workflows.md](../../quality/Workflows.md), PR [#199](https://github.com/eric-faure-dunand/AREA/pull/199), [#197](https://github.com/eric-faure-dunand/AREA/pull/197), [#201](https://github.com/eric-faure-dunand/AREA/pull/201) |
| Relecture des autres | 46 relectures sur 39 PR des autres membres, dont 10 avec un commentaire écrit | Section 6 |

## 2. Méthode et pilotage : clarifier le périmètre du MVP

### Le problème

Plusieurs sub-issues étaient marquées « si présent au MVP ». Le sujet ne disait pas si le mobile devait couvrir tout le parcours, si le workflow pouvait être créé par l'API, ce que devait contenir la première documentation technique, où déployer, ni quelle authentification était attendue. Tant que ces points restaient ouverts, l'équipe ne pouvait ni répartir le travail du Sprint 3 ni dire ce qui était en retard ([#109](https://github.com/eric-faure-dunand/AREA/issues/109)).

### Ce que j'ai fait

1. J'ai réduit les incertitudes à **cinq questions fermées** (Q1 à Q5), chacune reliée aux issues qu'elle débloque.
2. Je les ai posées au local manager lors du suivi du **vendredi 4 décembre 2026** et j'ai noté ses réponses dans un journal daté.
3. J'en ai déduit une **décision par issue** : à faire au MVP ou reportée au Final.
4. J'ai listé les **points ouverts** créés par les réponses (hébergeur, nom de domaine et HTTPS, secrets, emails de confirmation, charge du Sprint 3) et les suites à donner, avec un responsable proposé.

### Pourquoi ce choix

| Option | Pourquoi je ne l'ai pas retenue |
|---|---|
| Supposer le périmètre le plus petit | Risque de découvrir à la soutenance que le mobile complet ou le serveur en ligne étaient attendus. C'est arrivé : les deux étaient attendus |
| Tout faire « au cas où » | Charge impossible à tenir en un sprint ; on aurait dispersé l'effort au lieu de finir le parcours du MVP |
| Attendre que le sujet ou un autre groupe tranche | Le Sprint 3 commençait ; chaque jour d'attente retardait la répartition |

Poser la question coûte quelques minutes ; une mauvaise hypothèse coûte un sprint. Les réponses ont **changé le plan** : mobile sur tout le parcours (tâches M6 à M12 au MVP), serveur en ligne au lieu d'un lancement local, authentification locale **et** OIDC. Ces changements sont ensuite repris et analysés dans [MVP_PLAN_REVIEW.md](../MVP_PLAN_REVIEW.md) ([#137](https://github.com/eric-faure-dunand/AREA/issues/137), [#139](https://github.com/eric-faure-dunand/AREA/issues/139)).

### Limites

- Les réponses sont **orales** : la seule trace est le journal que j'ai tenu. Une confirmation écrite du local manager aurait été plus solide.
- Les points ouverts (hébergeur, domaine, emails) n'avaient pas encore de responsable à la fin du Sprint 3.

### Autres contributions de pilotage

- **Méthode** ([#6](https://github.com/eric-faure-dunand/AREA/issues/6), [#7](https://github.com/eric-faure-dunand/AREA/issues/7)) : Scrum comparé à la cascade, à Kanban et à XP ; sprints d'une semaine pour que les revues tombent sur les jalons. PR [#59](https://github.com/eric-faure-dunand/AREA/pull/59).
- **Écart au plan** ([#137](https://github.com/eric-faure-dunand/AREA/issues/137), [#139](https://github.com/eric-faure-dunand/AREA/issues/139)) : état des lieux chiffré du Milestone 1, puis analyse de chaque changement avec sa preuve et son coût. PR [#209](https://github.com/eric-faure-dunand/AREA/pull/209).
- **Features et critères du MVP** ([#142](https://github.com/eric-faure-dunand/AREA/issues/142), [#143](https://github.com/eric-faure-dunand/AREA/issues/143), [#146](https://github.com/eric-faure-dunand/AREA/issues/146) en cours). PR [#178](https://github.com/eric-faure-dunand/AREA/pull/178), [#183](https://github.com/eric-faure-dunand/AREA/pull/183).
- **Découpage en tâches** des premières semaines : catalogue de features, tâches du connecteur, du client web, arborescence de `doc/`. PR [#62](https://github.com/eric-faure-dunand/AREA/pull/62), [#71](https://github.com/eric-faure-dunand/AREA/pull/71), [#84](https://github.com/eric-faure-dunand/AREA/pull/84), [#98](https://github.com/eric-faure-dunand/AREA/pull/98).

## 3. Qualité : standards de code et relecture

### Le problème

Cinq membres écrivent trois projets (serveur, web, mobile). Sans règles communes, une relecture se résume à « ça a l'air bien » : on ne sait ni ce qui a été vérifié, ni sur quelle base une modification est refusée. Au 10 décembre, les PR mergées avaient presque toutes été approuvées **sans aucun commentaire**.

### Ce que j'ai fait

1. **Standards de code** ([#155](https://github.com/eric-faure-dunand/AREA/issues/155)) : langue et formatage, nommage, clean code, architecture, sécurité, Git. Chaque règle a un **identifiant** (par exemple ARCH-3 « pas de logique métier dans le controller », SEC-3 « DTO sur toutes les entrées »). PR [#178](https://github.com/eric-faure-dunand/AREA/pull/178).
2. **Procédure de relecture** ([#168](https://github.com/eric-faure-dunand/AREA/issues/168)) : qui relit (jamais l'auteur, relecture croisée client / serveur), délai de 48 h, contenu obligatoire (synthèse qui cite les règles, commentaire sur la ligne, décision), réglages des branches `dev` et `prod`, journal des relectures à chaque jalon. PR [#180](https://github.com/eric-faure-dunand/AREA/pull/180).
3. **Checklist dans le modèle de PR**, pour que le relecteur parcoure les mêmes points à chaque fois.

### Pourquoi ce choix

- **Des identifiants plutôt que des principes** : « ARCH-3 : logique métier dans le controller » se vérifie et se discute ; « le code n'est pas propre » ne se discute pas. L'auteur sait quoi corriger, le relecteur sait quoi vérifier.
- **Un linter ne suffit pas** : il vérifie le format et le nommage, pas l'architecture ni la sécurité. La relecture humaine couvre ce que l'outil ne voit pas ; l'outil évite de perdre la relecture sur des espaces.
- **Pas d'approbation vide** : une approbation sans texte ne prouve pas qu'on a lu. La synthèse sert de trace pour l'équipe et de preuve pour la compétence C14.

### Limites

La règle est écrite mais **pas encore appliquée**, y compris par moi : sur mes 11 relectures depuis le 10 décembre, une seule contient un commentaire (section 6.3). Le journal `doc/quality/REVIEW_LOG.md` prévu à chaque jalon, qui est de ma responsabilité de Scrum Master, n'est pas encore créé.

### Autres contributions de qualité et d'architecture

- **Persistance** ([#18](https://github.com/eric-faure-dunand/AREA/issues/18) à [#20](https://github.com/eric-faure-dunand/AREA/issues/20)) : grille, PoC sur trois bases et choix de PostgreSQL ; c'est la décision que je défends à l'oral ([DEFENSE_MEMBRE_4.md](../../RNCP/DEFENSE_MEMBRE_4.md), [#309](https://github.com/eric-faure-dunand/AREA/issues/309)). PR [#92](https://github.com/eric-faure-dunand/AREA/pull/92).
- **Architecture** ([#130](https://github.com/eric-faure-dunand/AREA/issues/130)) : composants, interactions et style. Monolithe modulaire NestJS, hooks dans le même processus, micro-services et worker séparé écartés pour ce projet. PR [#205](https://github.com/eric-faure-dunand/AREA/pull/205).
- **Spécification du workflow** ([#117](https://github.com/eric-faure-dunand/AREA/issues/117)) et **comportements à tester** ([#150](https://github.com/eric-faure-dunand/AREA/issues/150)). PR [#178](https://github.com/eric-faure-dunand/AREA/pull/178), [#199](https://github.com/eric-faure-dunand/AREA/pull/199).
- **Contrat d'API** : liste des endpoints du MVP et description OpenAPI ([#163](https://github.com/eric-faure-dunand/AREA/issues/163), [#164](https://github.com/eric-faure-dunand/AREA/issues/164)). PR [#186](https://github.com/eric-faure-dunand/AREA/pull/186), [#197](https://github.com/eric-faure-dunand/AREA/pull/197), [#201](https://github.com/eric-faure-dunand/AREA/pull/201).
- **Lancement et clone neuf** ([#115](https://github.com/eric-faure-dunand/AREA/issues/115), [#116](https://github.com/eric-faure-dunand/AREA/issues/116)) : section de lancement et vérification de la stack depuis un clone neuf ([DEPLOY_CHECK.md](../DEPLOY_CHECK.md)).

## 4. Mes contributions dans l'historique

### Issues

| État | Issues |
|---|---|
| Fermées | [#6](https://github.com/eric-faure-dunand/AREA/issues/6), [#7](https://github.com/eric-faure-dunand/AREA/issues/7), [#10](https://github.com/eric-faure-dunand/AREA/issues/10), [#18](https://github.com/eric-faure-dunand/AREA/issues/18), [#19](https://github.com/eric-faure-dunand/AREA/issues/19), [#20](https://github.com/eric-faure-dunand/AREA/issues/20), [#21](https://github.com/eric-faure-dunand/AREA/issues/21) à [#24](https://github.com/eric-faure-dunand/AREA/issues/24), [#29](https://github.com/eric-faure-dunand/AREA/issues/29), [#34](https://github.com/eric-faure-dunand/AREA/issues/34), [#38](https://github.com/eric-faure-dunand/AREA/issues/38), [#43](https://github.com/eric-faure-dunand/AREA/issues/43), [#45](https://github.com/eric-faure-dunand/AREA/issues/45), [#47](https://github.com/eric-faure-dunand/AREA/issues/47), [#48](https://github.com/eric-faure-dunand/AREA/issues/48), [#109](https://github.com/eric-faure-dunand/AREA/issues/109), [#115](https://github.com/eric-faure-dunand/AREA/issues/115), [#116](https://github.com/eric-faure-dunand/AREA/issues/116), [#117](https://github.com/eric-faure-dunand/AREA/issues/117), [#130](https://github.com/eric-faure-dunand/AREA/issues/130), [#137](https://github.com/eric-faure-dunand/AREA/issues/137), [#139](https://github.com/eric-faure-dunand/AREA/issues/139), [#142](https://github.com/eric-faure-dunand/AREA/issues/142), [#143](https://github.com/eric-faure-dunand/AREA/issues/143), [#150](https://github.com/eric-faure-dunand/AREA/issues/150), [#155](https://github.com/eric-faure-dunand/AREA/issues/155), [#163](https://github.com/eric-faure-dunand/AREA/issues/163), [#164](https://github.com/eric-faure-dunand/AREA/issues/164), [#168](https://github.com/eric-faure-dunand/AREA/issues/168) |
| Ouvertes | [#101](https://github.com/eric-faure-dunand/AREA/issues/101), [#141](https://github.com/eric-faure-dunand/AREA/issues/141), [#146](https://github.com/eric-faure-dunand/AREA/issues/146), [#154](https://github.com/eric-faure-dunand/AREA/issues/154), [#166](https://github.com/eric-faure-dunand/AREA/issues/166), [#167](https://github.com/eric-faure-dunand/AREA/issues/167), [#172](https://github.com/eric-faure-dunand/AREA/issues/172) |

### Pull requests

23 PR ouvertes, 21 mergées. Les plus importantes pour l'explication :

| PR | Contenu | Issues |
|---|---|---|
| [#59](https://github.com/eric-faure-dunand/AREA/pull/59) | Méthode de gestion de projet | #6, #7 |
| [#176](https://github.com/eric-faure-dunand/AREA/pull/176), [#179](https://github.com/eric-faure-dunand/AREA/pull/179) | Périmètre du MVP et corrections demandées en relecture | #109 |
| [#178](https://github.com/eric-faure-dunand/AREA/pull/178) | Standards de code, checklist, features, spécification | #155, #142, #137, #109, #117 |
| [#180](https://github.com/eric-faure-dunand/AREA/pull/180) | Procédure de relecture | #168 |
| [#183](https://github.com/eric-faure-dunand/AREA/pull/183) | Critères observables du MVP | #143 |
| [#186](https://github.com/eric-faure-dunand/AREA/pull/186), [#197](https://github.com/eric-faure-dunand/AREA/pull/197), [#201](https://github.com/eric-faure-dunand/AREA/pull/201) | Endpoints du MVP, OpenAPI | #163, #164 |
| [#199](https://github.com/eric-faure-dunand/AREA/pull/199) | Comportements à tester | #150 |
| [#205](https://github.com/eric-faure-dunand/AREA/pull/205) | Architecture | #130 |
| [#209](https://github.com/eric-faure-dunand/AREA/pull/209) | Analyse des changements du plan | #139 |

Les autres : [#60](https://github.com/eric-faure-dunand/AREA/pull/60), [#62](https://github.com/eric-faure-dunand/AREA/pull/62), [#66](https://github.com/eric-faure-dunand/AREA/pull/66), [#71](https://github.com/eric-faure-dunand/AREA/pull/71), [#78](https://github.com/eric-faure-dunand/AREA/pull/78), [#79](https://github.com/eric-faure-dunand/AREA/pull/79), [#84](https://github.com/eric-faure-dunand/AREA/pull/84), [#92](https://github.com/eric-faure-dunand/AREA/pull/92), [#98](https://github.com/eric-faure-dunand/AREA/pull/98). Non mergées : [#61](https://github.com/eric-faure-dunand/AREA/pull/61), [#195](https://github.com/eric-faure-dunand/AREA/pull/195) (remplacée par #197).

### Commits

46 commits (hors merges) sur `dev`, du 27/11 au 15/12/2026. Commits représentatifs :

| Commit | Message | PR |
|---|---|---|
| [4ce78cf](https://github.com/eric-faure-dunand/AREA/commit/4ce78cf) | add mrthod plan | #59 |
| [6e6d290](https://github.com/eric-faure-dunand/AREA/commit/6e6d290) | add mvp | #176 |
| [5167f46](https://github.com/eric-faure-dunand/AREA/commit/5167f46) | add coding standart & checklist template | #178 |
| [91c0b4f](https://github.com/eric-faure-dunand/AREA/commit/91c0b4f) | add approving pr rules | #180 |
| [62c2285](https://github.com/eric-faure-dunand/AREA/commit/62c2285) | add reading section | #180 |
| [98e0c3a](https://github.com/eric-faure-dunand/AREA/commit/98e0c3a) | add component archi doc | #205 |
| [5bb82d9](https://github.com/eric-faure-dunand/AREA/commit/5bb82d9) | add mvp annalysis | #209 |

## 5. Relectures demandées sur mes PR

J'ai demandé une relecture sur chacune de mes PR : **22 relectures reçues sur 21 PR**, par Hilal (11), Eric (8), Florent (2) et Ana (1).

| Constat | Détail |
|---|---|
| Une demande de changement | [#176](https://github.com/eric-faure-dunand/AREA/pull/176#pullrequestreview-6191845897) par Hilal ; le détail a été donné sur Discord, et la correction est la PR [#179](https://github.com/eric-faure-dunand/AREA/pull/179) (« les changements que t'as demandés ») |
| 21 approbations | Toutes **sans commentaire**, même après la règle de #168 |

Ce que j'en retiens : la discussion a eu lieu, mais **hors de GitHub**, donc sans trace vérifiable. Une demande de changement doit au moins résumer le problème dans la relecture.

## 6. Relectures faites pour les autres (C14)

### 6.1 Volume

**46 relectures sur 39 PR** des autres membres, du 26/11 au 15/12/2026 :

| Auteur relu | Relectures |
|---|---|
| Hilal | 17 |
| Florent | 10 |
| Ana | 10 |
| Eric | 9 |

### 6.2 Relectures argumentées

Ce sont les preuves de relecture que je présente : chacune explique ce qui ne va pas et ce qu'il faut changer.

| PR relue | Auteur | Décision | Ce que j'ai relevé | Pourquoi |
|---|---|---|---|---|
| [#63](https://github.com/eric-faure-dunand/AREA/pull/63#pullrequestreview-6104292521) | Hilal | Changements demandés | Retirer la phrase d'introduction qui recopie l'issue | Le document doit se lire seul ; le contexte de l'issue est déjà dans la PR |
| [#65](https://github.com/eric-faure-dunand/AREA/pull/65#pullrequestreview-6104350392) | Hilal | Changements demandés | La PR visait `prod` au lieu de `dev` | Règle de branches : rien ne va sur `prod` sans passer par `dev` |
| [#65](https://github.com/eric-faure-dunand/AREA/pull/65#pullrequestreview-6104376020) | Hilal | Changements demandés | Retirer le renvoi à ma proposition d'architecture | Le document devait présenter **sa** proposition ; citer la mienne rendait la comparaison incohérente |
| [#67](https://github.com/eric-faure-dunand/AREA/pull/67#pullrequestreview-6109774659) | Ana | Changements demandés | Une partie mal présentée à reprendre | Lisibilité du document |
| [#68](https://github.com/eric-faure-dunand/AREA/pull/68#pullrequestreview-6110015885) | Ana | Changements demandés | Retirer l'en-tête de statut ; **ajouter des liens vers les fichiers cités** | Un lecteur doit pouvoir vérifier une référence en un clic |
| [#69](https://github.com/eric-faure-dunand/AREA/pull/69#pullrequestreview-6110747738) | Hilal | Changements demandés | Retirer la phrase qui recopie l'issue | Même règle que #63 |
| [#97](https://github.com/eric-faure-dunand/AREA/pull/97#pullrequestreview-6132251952) | Florent | Changements demandés | Retirer un paragraphe de provenance avec des liens figés sur un commit | Les liens vers un commit précis vieillissent ; le document doit pointer vers la version courante |
| [#175](https://github.com/eric-faure-dunand/AREA/pull/175#pullrequestreview-6187163079) | Hilal | Approuvée | Approbation avec commentaire | Valider un point anticipé par l'auteur |
| [#185](https://github.com/eric-faure-dunand/AREA/pull/185#pullrequestreview-6327824598) | Florent | Approuvée | Le fichier `docker-compose` serait à revoir | Signaler un risque sans bloquer la PR |

Chaque PR avec changements demandés a ensuite été corrigée par l'auteur puis approuvée ([#63](https://github.com/eric-faure-dunand/AREA/pull/63), [#65](https://github.com/eric-faure-dunand/AREA/pull/65), [#67](https://github.com/eric-faure-dunand/AREA/pull/67), [#68](https://github.com/eric-faure-dunand/AREA/pull/68), [#69](https://github.com/eric-faure-dunand/AREA/pull/69), [#97](https://github.com/eric-faure-dunand/AREA/pull/97)) : la relecture a eu un effet sur le contenu mergé.

### 6.3 Ce qui manque, honnêtement

- **36 de mes 46 relectures sont des approbations vides.** Elles ne prouvent pas ce que j'ai vérifié.
- Mes commentaires portent surtout sur la **forme des documents** (phrases recopiées, liens, branche cible). Je n'ai pas encore relu de code en citant une règle des standards (ARCH, SEC, TEST).
- **Depuis la règle de #168 (10/12)**, que j'ai moi-même écrite : 11 relectures, 1 seule avec un commentaire ([#185](https://github.com/eric-faure-dunand/AREA/pull/185#pullrequestreview-6327824598)). C'est la limite la plus nette de ma contribution qualité : j'ai posé la règle sans l'appliquer.

### 6.4 Ce que je change pour le Final

1. Chaque relecture que je fais contient une **synthèse qui cite les règles** vérifiées, comme l'exemple de [HOWTOCONTRIBUTE.md](../../HOWTOCONTRIBUTE.md#ce-que-doit-contenir-une-relecture), y compris quand j'approuve.
2. Je relis au moins une PR de **code serveur** et une de **code client** par sprint, pour sortir de la relecture de documentation.
3. Je crée `doc/quality/REVIEW_LOG.md` avec le tableau des PR du MVP, comme prévu par la procédure, et je le mets à jour à chaque jalon.
4. Je fais demander l'activation de *Dismiss stale pull request approvals* sur `dev` et `prod`, pour qu'une approbation ne survive pas à de nouveaux commits.

## 7. Vérifier ces chiffres

Les chiffres des sections 5 et 6 viennent de l'API GitHub au 16/12/2026. Pour les recalculer :

```bash
for p in 1 2 3; do gh api "repos/eric-faure-dunand/AREA/pulls?state=all&per_page=100&page=$p" --jq '.[] | select(.user.login=="AyoSoja") | "\(.number) \(.merged_at != null) \(.title)"'; done
```

```bash
for n in $(for p in 1 2 3; do gh api "repos/eric-faure-dunand/AREA/pulls?state=all&per_page=100&page=$p" --jq '.[].number'; done); do gh api "repos/eric-faure-dunand/AREA/pulls/$n/reviews" --jq ".[] | select(.user.login==\"AyoSoja\") | \"$n \(.state) \(.body | length)\""; done
```

```bash
git log origin/dev --author="Soha Larbi" --author="AyoSoja" --no-merges --oneline
```
