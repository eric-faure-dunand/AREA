# Contribution du membre 5 : Florent Serra

| | |
|---|---|
| Membre | Florent Serra, GitHub [Polturgust-tek](https://github.com/Polturgust-tek) |
| Rôle | Client web (avec Soha), responsable de la feature SEC-CRYPTO |
| Issue | [#173](https://github.com/eric-faure-dunand/AREA/issues/173) |
| État au | 26/12/2026 |

Ce document sert de support à l'explication orale de ma contribution. L'historique appuie l'explication, il ne la remplace pas.

## 1. En bref

| Domaine | Ce que j'ai fait | Preuve principale |
|---|---|---|
| Choix du front-end | Même application dans quatre frameworks, deux formes de builder, puis document de sélection | [FRONTEND_POC.md](../../selection/technologies/FRONTEND_POC.md), [FRONTEND_SELECTION.md](../../selection/technologies/FRONTEND_SELECTION.md), PR [#96](https://github.com/eric-faure-dunand/AREA/pull/96), [#97](https://github.com/eric-faure-dunand/AREA/pull/97) |
| Contrat entre web et serveur | Routes, erreurs et questions du web, base de l'OpenAPI écrite ensuite par Soha | [WEB_API_NEEDS.md](../../Frontend/WEB_API_NEEDS.md), PR [#177](https://github.com/eric-faure-dunand/AREA/pull/177) |
| **Client web** | Socle, écrans de compte, français et anglais, accessibilité, tests, CI | [project/web](../../../project/web), PR [#185](https://github.com/eric-faure-dunand/AREA/pull/185), [#191](https://github.com/eric-faure-dunand/AREA/pull/191), [#337](https://github.com/eric-faure-dunand/AREA/pull/337) |
| Docker Compose | Lancement du serveur, du web et de l'APK en une commande ; justification des conteneurs | [docker-compose.yml](../../../docker-compose.yml), [ADR-002](../../architecture/decisions/ADR-002-decomposition-en-conteneurs.md), PR [#192](https://github.com/eric-faure-dunand/AREA/pull/192), [#202](https://github.com/eric-faure-dunand/AREA/pull/202) |
| **SEC-CRYPTO** | Chiffrement des credentials des services | [ADR-006](../../architecture/decisions/ADR-006-chiffrement-des-jetons.md), [SEC_CRYPTO.md](../../features/SEC_CRYPTO.md), PR [#336](https://github.com/eric-faure-dunand/AREA/pull/336) |
| Plan | Changements significatifs depuis le Milestone 1, puis plan restant | [MVP_PLAN_REVIEW.md](../MVP_PLAN_REVIEW.md), PR [#203](https://github.com/eric-faure-dunand/AREA/pull/203) ; [#340](https://github.com/eric-faure-dunand/AREA/pull/340), en relecture |

En relecture au 26/12 : [#338](https://github.com/eric-faure-dunand/AREA/pull/338) (ADR des clients et du builder), [#339](https://github.com/eric-faure-dunand/AREA/pull/339) (modèle de workflow du web), [#340](https://github.com/eric-faure-dunand/AREA/pull/340) (plan restant).

## 2. Décisions que je défends

### Builder en liste d'étapes

- **Besoin :** construire tout le workflow au clavier, sans maximum de réactions.
- **Alternative :** un canvas de nœuds reliés, prototypé avec le même workflow.
- **Preuve :** pour afficher 25 réactions, le canvas dézoome à 0,22 et ses libellés font moins de 3 px ; la liste reste lisible.
- **Compromis :** la condition se lit moins vite, et il faut plus d'appuis sur Tab. Le builder réel n'est pas encore fait.

### React pour le client web

- **Besoin :** WCAG AA, deux langues, contrat OpenAPI, CSP stricte.
- **Alternatives :** Vue, Svelte, Angular, avec la même application et la même suite de 48 tests.
- **Preuve :** React est le seul sans vulnérabilité signalée et sans réglage pour la CSP.
- **Compromis :** build plus lourd que Vue (91 kB contre 55 kB). La compétence de l'équipe n'a pas été mesurée.

### Chiffrement dans la persistance

- **Besoin :** un dump de la base ne doit révéler aucun jeton tiers, et un jeton modifié doit être refusé.
- **Alternatives :** `pgcrypto`, chiffrement du disque, coffre externe, ou chiffrement par chaque appelant.
- **Preuve :** sur PostgreSQL 16, aucune valeur en clair dans la table ; un octet modifié est refusé.
- **Compromis :** l'équipe gère la clé, et la perdre oblige à reconnecter les services. Ce choix a changé l'interface prévue par Ana et Eric ; la PR [#336](https://github.com/eric-faure-dunand/AREA/pull/336) l'explique et ils l'ont tous les deux approuvée.

## 3. Ce qui a changé en cours de route

| Constat | Ce que j'ai changé |
|---|---|
| La première version de mes besoins d'API disait au serveur comment travailler | Réécrite en besoins et en questions avant la relecture ([#177](https://github.com/eric-faure-dunand/AREA/pull/177)) |
| Une seule PR pour tout le client web était trop grosse à relire | [#184](https://github.com/eric-faure-dunand/AREA/pull/184) fermée et découpée en [#185](https://github.com/eric-faure-dunand/AREA/pull/185), [#191](https://github.com/eric-faure-dunand/AREA/pull/191) et [#192](https://github.com/eric-faure-dunand/AREA/pull/192) |
| Le formulaire annonçait 8 caractères de mot de passe, le serveur en exige 12 (écart relevé par Ana) | Corrigé avec le passage au contrat du serveur ([#337](https://github.com/eric-faure-dunand/AREA/pull/337)) |

## 4. Relectures

### Reçues

Mes 11 PR mergées ont toutes été approuvées : 9 par Soha (dont [#177](https://github.com/eric-faure-dunand/AREA/pull/177) avec Ana), [#336](https://github.com/eric-faure-dunand/AREA/pull/336) par Eric et Ana, [#337](https://github.com/eric-faure-dunand/AREA/pull/337) par Ana. Une demande de changement : retirer un paragraphe avec des liens figés sur un commit ([#97](https://github.com/eric-faure-dunand/AREA/pull/97)), corrigé avant le merge.

### Faites pour les autres (C14)

7 relectures : [#187](https://github.com/eric-faure-dunand/AREA/pull/187) et [#212](https://github.com/eric-faure-dunand/AREA/pull/212) (Eric), [#188](https://github.com/eric-faure-dunand/AREA/pull/188) (Hilal), [#201](https://github.com/eric-faure-dunand/AREA/pull/201) et [#205](https://github.com/eric-faure-dunand/AREA/pull/205) (Soha), [#342](https://github.com/eric-faure-dunand/AREA/pull/342) et [#343](https://github.com/eric-faure-dunand/AREA/pull/343) (Ana). **Toutes sont des approbations sans commentaire** : elles ne prouvent pas ce que j'ai vérifié, et ne respectent pas la règle de [HOWTOCONTRIBUTE.md](../../HOWTOCONTRIBUTE.md#relecture).

Pour le Final : une synthèse qui cite les règles vérifiées dans chaque relecture, et en priorité les PR du serveur qui touchent les routes utilisées par le web.

## 5. Limites et suite

- Le builder n'est pas commencé, à part le modèle de données ([#339](https://github.com/eric-faure-dunand/AREA/pull/339)). C'est ma prochaine étape (WB4, puis WB7).
- La connexion Google n'est pas utilisable : le bouton existe côté web, mais les routes OIDC du serveur ne sont pas encore livrées.
- SEC-CRYPTO : restent le dump « avant » chiffrement, la commande de rotation de clé et la vérification des journaux.
- Il me reste moins de points que la moyenne de l'équipe (section 4.4 du plan restant, [#340](https://github.com/eric-faure-dunand/AREA/pull/340)) : je peux reprendre du travail.

## 6. Vérifier

```bash
gh pr list --repo eric-faure-dunand/AREA --author Polturgust-tek --state all --limit 50
git log origin/dev --author="^Flo <" --no-merges --oneline
```

61 commits hors merges sur `dev`, du 01/12 au 26/12/2026. Issues fermées : [#1](https://github.com/eric-faure-dunand/AREA/issues/1), [#11](https://github.com/eric-faure-dunand/AREA/issues/11), [#12](https://github.com/eric-faure-dunand/AREA/issues/12), [#30](https://github.com/eric-faure-dunand/AREA/issues/30), [#38](https://github.com/eric-faure-dunand/AREA/issues/38), [#112](https://github.com/eric-faure-dunand/AREA/issues/112), [#114](https://github.com/eric-faure-dunand/AREA/issues/114), [#131](https://github.com/eric-faure-dunand/AREA/issues/131), [#138](https://github.com/eric-faure-dunand/AREA/issues/138), [#157](https://github.com/eric-faure-dunand/AREA/issues/157).
