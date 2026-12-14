# Contribution de Florent (membre 5)

- **Rôle :** client web (avec Soha), responsable de la feature SEC-CRYPTO
- **Mise à jour :** 14/12/2026, Sprint 3
- **Issue :** [#173](https://github.com/eric-faure-dunand/AREA/issues/173)

## 1. Ce que j'ai fait

### Milestone 1 (Plan)

| Travail | Pourquoi | Preuves |
|---|---|---|
| Code exploratoire front-end : la même application dans React, Vue, Svelte et Angular, servie par Docker avec une CSP stricte, puis les deux formes de builder en React et Vue | Choisir le framework web et la forme du builder sur des mesures, pas sur la réputation | [#11](https://github.com/eric-faure-dunand/AREA/issues/11), PR [#96](https://github.com/eric-faure-dunand/AREA/pull/96), [FRONTEND_POC.md](../../selection/technologies/FRONTEND_POC.md) |
| Document de sélection front-end (client web) | Livrable du Plan ; conclusion : React + Vite + TypeScript, builder en liste d'étapes | [#12](https://github.com/eric-faure-dunand/AREA/issues/12), PR [#97](https://github.com/eric-faure-dunand/AREA/pull/97), [FRONTEND_SELECTION.md](../../selection/technologies/FRONTEND_SELECTION.md) |

### Milestone 2 (MVP)

| Travail | Pourquoi | Preuves |
|---|---|---|
| Besoins du client web envers le serveur : routes, erreurs, questions | Permettre au web et au serveur d'avancer en parallèle sur un contrat commun | PR [#177](https://github.com/eric-faure-dunand/AREA/pull/177), [WEB_API_NEEDS.md](../../Frontend/WEB_API_NEEDS.md) |
| Projet web et linter selon les standards (WC1) | Socle commun du client web pour Soha et moi | [#157](https://github.com/eric-faure-dunand/AREA/issues/157), `project/web/eslint.config.mjs` |
| Traductions FR / EN (L2), palette et composants accessibles (L5, L6) | Deux langues et WCAG AA exigés par le sujet | `project/web/src/i18n/`, `src/components/`, contrastes dans le [README du client web](../../../project/web/README.md) |
| Client API généré et serveur factice (WC3) | Travailler avant que le serveur publie son OpenAPI, sans coder de faux serveur | `project/web/src/api/`, `project/web/mock/openapi.yaml` |
| Écrans de compte et session (U12, L9, WC6) | Écrans exigés au MVP ; aucun jeton lisible par la page | `project/web/src/pages/`, `src/hooks/useSession.tsx` |
| Tests fonctionnels avec axe sur chaque page (B1) | Prouver l'accessibilité et le parcours, pas seulement l'affirmer | `project/web/e2e/` |
| Conteneur web (D4) | Client web servi dans la stack avec une CSP stricte | [#112](https://github.com/eric-faure-dunand/AREA/issues/112), `project/web/Dockerfile`, `test/testContainer.sh` |
| Docker Compose du MVP : serveur, client web, construction de l'APK servi sur `/client.apk` | Une commande lance tout le produit (#114) | [#114](https://github.com/eric-faure-dunand/AREA/issues/114), `docker-compose.yml` |
| CI du client web (WC2) | Lint, tests et build à chaque contribution, en attendant la CI commune | `.github/workflows/web.yml` |
| ADR des clients et du builder (AD-4, WB1) | Consigner les choix du Plan (ENG-ADR) | [ADR-004](../../architecture/decisions/ADR-004-clients-web-et-mobile.md), [ADR-005](../../architecture/decisions/ADR-005-forme-du-builder.md) |
| SEC-CRYPTO : inventaire des données sensibles et conception du chiffrement (SC-1, SC-2) | Avancement prévu au MVP pour la feature de secours | [#144](https://github.com/eric-faure-dunand/AREA/issues/144), [SEC_CRYPTO.md](../../features/SEC_CRYPTO.md), [ADR-006](../../architecture/decisions/ADR-006-chiffrement-des-jetons.md) |
| Changements significatifs depuis le Plan | Partie 2 de l'analyse du plan | [#138](https://github.com/eric-faure-dunand/AREA/issues/138), [MVP_PLAN_REVIEW.md](../MVP_PLAN_REVIEW.md) §2 |

Le travail du Milestone 2 est réparti en PR plus petites : socle du client web [#185](https://github.com/eric-faure-dunand/AREA/pull/185) (mergée le 14/12), écrans de compte [#191](https://github.com/eric-faure-dunand/AREA/pull/191), Docker Compose [#192](https://github.com/eric-faure-dunand/AREA/pull/192).

## 2. Décisions que je défends

| Décision | Besoin | Alternatives | Preuves | Compromis |
|---|---|---|---|---|
| Builder en liste d'étapes ([ADR-005](../../architecture/decisions/ADR-005-forme-du-builder.md)) | Construire tout le workflow au clavier, sans maximum de réactions | Canvas, assistant à formulaire | Prototypes mesurés : 25 réactions lisibles en liste, zoom à 0,22 sur le canvas | Condition moins visuelle ; gestion du focus à soigner |
| React pour le client web ([ADR-004](../../architecture/decisions/ADR-004-clients-web-et-mobile.md)) | WCAG AA, deux langues, OpenAPI, CSP stricte | Vue, Svelte, Angular | 48 tests fonctionnels identiques sur les quatre candidats | Build plus lourd que Vue |
| Chiffrement applicatif des jetons ([ADR-006](../../architecture/decisions/ADR-006-chiffrement-des-jetons.md)) | Un dump ne révèle aucun jeton tiers | `pgcrypto`, chiffrement du disque, coffre externe | À produire avec SC-3 (dump avant / après, altération) | Gestion de la clé par l'équipe |

## 3. Relectures

Aucune relecture faite pour un autre membre au 14/12. Une relecture m'est demandée sur [#187](https://github.com/eric-faure-dunand/AREA/pull/187) (modèle de workflow, Eric). Les prochaines PR du serveur (OpenAPI, authentification) sont celles que je relirai, selon la règle de relecture croisée client / serveur de [HOWTOCONTRIBUTE.md](../../HOWTOCONTRIBUTE.md#relecture).

## 4. Limites et suite

- Le builder (WB2, WB4, WB7, WB10) n'est pas commencé ; il n'est plus bloquant pour le MVP ([MVP_SCOPE.md](../MVP_SCOPE.md) Q2).
- Le chiffrement (SC-3, SC-4) attend le stockage des connexions (C4) ; C8 est bloquée pour la même raison.
- Attributions en double à trancher : écran des services (CX-5 et C11), ADR de persistance (T5 et AD-3).
- Documentation d'authentification et du client web (TD-8, TD-9, TD-11) : Sprint 3 et Final.
