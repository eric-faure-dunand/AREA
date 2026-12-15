# Plan des tâches : rapport d'audit d'accessibilité

## 1. Décisions de méthode

| Sujet | Décision | Justification |
|---|---|---|
| Outil web | **axe DevTools / axe-core** | Référence du marché, chaque résultat cite la règle WCAG concernée, exécutable en test automatisé |
| Outils mobile | **Accessibility Scanner + TalkBack** (manuel) **et** tests Flutter de sémantique et de guidelines (automatisés) | Les tests automatisés détectent les régressions ; le test sur appareil mesure ce que perçoit vraiment un utilisateur |
| Cadence | **Contrôle automatique à chaque sprint**, **audit manuel au MVP et au Final** | Les régressions sont vues tout de suite ; la comparaison MVP → Final prouve ce qui a été corrigé |
| Version de WCAG | À fixer en Sprint 0 (**2.1 AA ou 2.2 AA**) et consigner dans un ADR | Le sujet dit « niveau AA » sans préciser la version |

Limite à écrire dans le rapport : les outils automatiques ne détectent qu'une partie des problèmes. Aucun score d'outil ne vaut déclaration de conformité ; les contrôles manuels (clavier, lecteur d'écran, zoom) sont indispensables.

## 2. Périmètre : écrans audités (proposition)

Parcours principal, dans **les deux langues** :

1. Inscription et confirmation du compte
2. Connexion (locale et fournisseur externe)
3. Liste des services et abonnement (autorisation OAuth2)
4. Création d'une AREA (builder, **web uniquement**)
5. Liste des workflows, activation / désactivation
6. Historique d'exécution d'un workflow
7. Configuration de l'adresse du serveur (**mobile uniquement**)

Le builder n'existe que sur le web ; les écrans 5 et 6 existent sur les deux clients. Le périmètre exact est figé en Sprint 0 (tâche A1).

## 3. Tâches

Estimations en story points (Fibonacci). Les responsables sont à renseigner.

### A. Cadrage (Sprint 0)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| A1 | Fixer le périmètre : liste d'écrans par client, langues, version WCAG (ADR) | 2 | Toute l'équipe | 0 | — | Liste d'écrans validée en planning ; ADR de la version WCAG commité |
| A2 | POC des outils : axe-core sur une page web, `meetsGuideline` / sémantique sur un écran Flutter, test d'Accessibility Scanner sur appareil | 3 | Hilal | 0 | A1 | Un résultat réel de chaque outil, consigné dans le document de sélection technologique |
| A3 | Rédiger le gabarit de rapport `docs/accessibility.md` (voir section 5) | 2 | Soha | 0 | A1 | Gabarit commité avec toutes les rubriques demandées par le sujet |

### B. Contrôle automatique continu (Sprints 1 à 3)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| B1 | Intégrer axe-core aux tests du client web et à la CI (une page = un test) | 3 | Florent | 1 | A2, CI en place | Un défaut volontaire fait échouer le test sur une PR |
| B2 | Intégrer les tests Flutter de sémantique et de guidelines (étiquettes, taille des zones tactiles, contraste) à la CI | 3 | Eric | 1 | A2, CI en place | Un défaut volontaire fait échouer le test sur une PR |
| B3 | Ajouter le contrôle d'accessibilité à la Definition of Done et définir le seuil bloquant | 1 | Soha | 1 | B1, B2 | Définition mise à jour dans `PROJECT_MANAGEMENT.md` |
| B4 | Vérifier à chaque sprint les deux langues sur le parcours principal (libellés manquants, textes tronqués, `lang` correct) | 2 | Soha | 2 | B1, B2 | Contrôle noté dans le registre des constats à chaque sprint review |

### C. Audit manuel du MVP (Sprint 3)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| C1 | Audit manuel du **web** : axe DevTools, navigation clavier, focus visible, contrastes, zoom 200 %, lecteur d'écran | 3 | Ana | 3 | Écrans du MVP figés | Constats consignés avec écran, règle WCAG et sévérité |
| C2 | Audit manuel du **mobile** : Accessibility Scanner, TalkBack, taille de police, zones tactiles | 3 | Hilal | 3 | Écrans du MVP figés | Constats consignés avec écran, appareil et sévérité |
| C3 | Tenir le **registre des constats** (identifiant, écran, outil, règle, sévérité, statut) | 2 | Eric | 3 | C1, C2 | Registre commité, chaque constat a un statut : à corriger, corrigé, non corrigé |
| C4 | Écrire le **rapport intermédiaire** du MVP et le committer | 2 | Soha | 3 | C3 | Rapport daté, sans embellissement, versionné dans le dépôt |
| C5 | Corriger les constats prioritaires du MVP (bloquants), avec nouveau contrôle | 5 | Web : Florent ; Mobile : Hilal | 3 puis 4 | C3 | Chaque correction a un nouveau test ou un nouveau contrôle consigné |

### D. Audit final et rapport (phase Final)

| ID | Tâche | Pts | Responsable | Sprint | Dépend de | Critère d'acceptation |
|---|---|---|---|---|---|---|
| D1 | Re-audit manuel complet du **web** (mêmes écrans, mêmes outils que C1) | 3 | Ana | 2 | Fonctionnalités gelées | Résultats comparables au MVP |
| D2 | Re-audit manuel complet du **mobile** (mêmes écrans, mêmes outils que C2) | 3 | Hilal | 2 | Fonctionnalités gelées | Résultats comparables au MVP |
| D3 | Corriger ce qui est corrigeable, **justifier le reste** (coût, risque, dépendance externe, décision) | 5 | Eric | 3 | D1, D2 | Chaque constat a un statut final et, s'il n'est pas corrigé, une justification |
| D4 | Rédiger le **rapport final** `docs/accessibility.md` à partir du gabarit | 3 | Soha | 3 | D3 | Toutes les rubriques remplies ; comparaison MVP → Final |
| D5 | Préparer la **démonstration en direct** de deux constats et deux corrections ; vérifier que chaque affirmation est démontrable | 2 | Toute l'equipe | 3 | D4 | Démonstration répétée ; le groupe sait défendre chaque affirmation |

**Total : 47 points** (cadrage 7, contrôle continu 9, audit MVP 15, audit final 16).

### Répartition (équité)

Aucun membre ne porte à lui seul l'audit : un responsable du web, un responsable du mobile, et un rapporteur qui tient le registre et rédige le rapport (C3, C4, D4). Les relectures croisées sont obligatoires : le développeur qui a écrit un écran ne le re-audite pas seul.

## 4. Gabarit du rapport `docs/accessibility.md`

1. **Périmètre** : clients, écrans, langues, version et niveau de WCAG visés.
2. **Méthode** : ce qui a été mesuré, contrôles automatiques et manuels, appareils et navigateurs utilisés, dates.
3. **Outils** : nom et version de chaque outil (axe DevTools / axe-core, Accessibility Scanner, TalkBack, tests Flutter).
4. **Écrans audités** : liste, avec ceux qui ne l'ont pas été et pourquoi.
5. **Résultats par écran** : tableau des constats (identifiant, règle WCAG, sévérité, outil, statut).
6. **Corrigé** : liste des corrections avec leur preuve (commit, test, nouveau contrôle).
7. **Non corrigé, et pourquoi** : chaque constat restant avec sa justification.
8. **Limites** : ce que les outils ne détectent pas, ce qui n'a pas été testé.
9. **Historique des audits** : MVP et Final, avec comparaison.

## 5. Règles d'honnêteté du rapport

- Chaque affirmation du rapport est **reproductible** ou **démontrable en direct** (le sujet précise qu'une affirmation non démontrable ne vaut rien).
- Les constats du MVP ne sont **jamais effacés** : ils restent dans l'historique avec leur statut.
- Aucun score d'outil n'est présenté comme une preuve de conformité.
- Les limites et les constats non corrigés sont écrits avec leurs raisons, sans minimisation.

## 6. Risques

| Risque | Atténuation |
|---|---|
| L'audit est repoussé à la fin et les défauts sont découverts trop tard | Contrôle automatique à chaque sprint dès le Sprint 1 (B1, B2) |
| Le builder (canvas) est difficile à rendre accessible | Prévoir une alternative clavier ou un mode formulaire dès sa conception ; sinon documenter la limite en section 7 du rapport |
| Un seul appareil Android pour les tests | Consigner le modèle et la version d'Android dans le rapport (section 2) |
| Une seule personne maîtrise le sujet | Relecture croisée et répartition web / mobile / rapporteur |
| Traductions incomplètes qui cassent l'accessibilité (libellés manquants) | Contrôle B4 à chaque sprint |
