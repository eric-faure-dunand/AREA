# ADR-008 : frontières du moteur de workflow

- Statut : Proposée, validation collective à confirmer
- Date / Sprint : 28/12/2026, mise à jour le 29/12/2026, Sprint 4
- Auteur(s) : Ana
- Tâches : ME1 du [plan du moteur](../../Backend/tasks/WORKFLOW_ENGINE_TASKS.md), AD-2 de [FEATURE.md](../../features/FEATURE.md), [#128](https://github.com/eric-faure-dunand/AREA/issues/128)

Eric a relu et approuvé la [PR #347](https://github.com/eric-faure-dunand/AREA/pull/347)
le 28/12/2026 et a confirmé son accord sur Discord. La validation de
l'équipe prévue par ME1 reste à confirmer.

## Pourquoi cet ADR

Le serveur et le web savent déjà représenter un workflow. Il reste à
préciser qui vérifie sa définition, qui déclenche une exécution et qui
enregistre le résultat de chaque étape. Ces choix déterminent notamment
ce qui se passe si l'utilisateur modifie son workflow pendant un run ou
si le serveur s'arrête après l'envoi d'un message.

## Besoin

Le [MVP](../../management/MVP_SCOPE.md) exige un workflow appartenant à
un utilisateur authentifié, enregistré par l'API après validation. Une fois
activé, il doit tourner sans client ouvert. Le propriétaire doit pouvoir
retrouver la branche suivie, les résultats des étapes et la cause d'un échec.

Le moteur doit pouvoir être testé avec un événement et des connecteurs
simulés, sans serveur HTTP, base de données ni compte chez un fournisseur.
Un nouveau connecteur doit pouvoir être ajouté sans modifier le parcours
des nœuds.

## Alternatives considérées

| Choix                                                                                  | Compromis pour AREA                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interpréteur dans un service NestJS qui appelle directement Drizzle et les API tierces | Peu d'interfaces au départ. Chaque fournisseur ajoute un cas au moteur et les tests du parcours doivent remplacer les dépendances techniques.                                                                              |
| Interpréteur TypeScript et interfaces pour les connecteurs et l'historique             | Le parcours se teste avec des doubles. Les adaptateurs doivent traduire les résultats et les erreurs de chaque fournisseur.                                                                                                |
| Graphe à liens libres ou définition imbriquée                                          | Le graphe permet des cycles et des fusions que le sujet interdit. La forme imbriquée déjà retenue suffit au parcours demandé. [Comparaison C12](../../RNCP/C12.md#13-alternatives-considérées)                             |
| Planificateur dans le serveur ou worker séparé                                         | Le worker isole les hooks, au prix d'un processus et d'une coordination supplémentaires. L'équipe a retenu le planificateur interne au MVP. [Architecture, §5](../ARCHITECTURE.md#5-décision--pas-de-worker-séparé-au-mvp) |

## Preuves

- Le [modèle serveur](../../../project/backend/src/workflows/workflowDefinition.ts) et le [modèle web](../../../project/web/src/api/workflowDefinition.ts) utilisent la même forme v1. Elle correspond à la liste d'étapes de l'[ADR-005](ADR-005-forme-du-builder.md).
- Les [tests du modèle](../../../project/backend/test/workflows/workflowDefinition.spec.ts) couvrent la relecture JSON sans perte et une chaîne de 500 réactions. Les [tests du DTO](../../../project/backend/test/workflows/dto/workflowDefinition.dto.spec.ts) vérifient la forme à travers le pipe de validation. Les [tests web](../../../project/web/src/api/workflowDefinition.spec.ts) refusent l'ancienne liste plate.
- Le [choix de persistance](../../Backend/selection/PERSISTANCE_SELECTION.md) documente les essais PostgreSQL. Le serveur dispose d'un [pool partagé](../../../project/backend/src/database/database.service.ts) et de migrations Drizzle selon l'[ADR-001](ADR-001-drizzle-persistence.md).
- La [PR #349](https://github.com/eric-faure-dunand/AREA/pull/349) livre l'enregistrement et la relecture. La [preuve 2 de C12](../../RNCP/C12.md#preuve-2--persistance-dun-workflow) décrit le choix du JSONB, les mesures et les limites de la persistance.

## Décision proposée

### Décisions existantes

Le [contrat v1](../../Frontend/WEB_API_NEEDS.md#61-définition) contient
`version: 1`, un `trigger`, la liste ordonnée `reactions` et une clé
`condition` obligatoire. Celle-ci vaut `null` ou porte deux listes
`onTrue` et `onFalse`. Une branche vide termine le run. Il faut au moins
une REAction dans l'ensemble du workflow, sans maximum structurel.
Les branches ne fusionnent pas et ne contiennent aucune autre condition.

Le trigger a pour identifiant `trigger`. Les autres nœuds utilisent
`node_N`. Les paramètres sont du texte. Les opérateurs autorisés sont
`equals`, `contains`, `greater_than` et `less_than`. Une référence
`{{ nœud.clé }}` vise une clé déclarée par un nœud antérieur.
La substitution traite les valeurs comme des données, sans évaluer de code.
[Règles d'assemblage](../../product/WORKFLOWS.md#4-règles-dassemblage)

Le serveur reste un monolithe modulaire NestJS. Les hooks tournent dans
le même processus que l'API. Si leur charge dégrade les temps de réponse
de l'API, l'équipe pourra isoler le module `hooks` dans un processus
distinct en conservant les mêmes interfaces.

### Enregistrement et relecture livrés avec #119

La [migration 0005](../../../project/backend/db/migrations/0005_workflows.sql)
crée la table `workflows`. Chaque ligne contient la définition v1 dans
une colonne JSONB. La relecture conserve le contenu et l'ordre des
réactions. L'ordre des clés et les espaces du JSON peuvent changer.
La colonne `user_id` est indexée et référence le propriétaire.
La suppression du compte supprime ses workflows en cascade.

Le [contrôleur](../../../project/backend/src/workflows/workflows.controller.ts)
utilise le garde U8 et `@CurrentSession()`. Les deux routes renvoient
`Cache-Control: no-store`.

- `POST /api/workflows` reçoit le nom et la définition. Le [service](../../../project/backend/src/workflows/workflows.service.ts)
  crée un workflow désactivé et renvoie la ligne enregistrée avec
  `201`, `enabled: false` et `state: "inactive"`.
- `GET /api/workflows/{id}` filtre sur l'identifiant et le propriétaire.
  La réponse est `200` pour le titulaire et `404 WORKFLOW_NOT_FOUND`
  pour un workflow inconnu ou appartenant à un autre compte.

Les DTO contrôlent la forme avant l'écriture. Ils refusent notamment
un tableau à la place d'un nœud. La validation métier reste à ajouter
dans ME3 et ME4, puis à exposer dans ME5. Une définition de forme
correcte peut encore contenir zéro réaction, des identifiants dupliqués
ou une référence interdite.

**Proposition pour l'activation.** Revalider les workflows enregistrés
avant l'introduction de ces règles avec le même validateur métier que
celui de la création. En cas d'échec, laisser le workflow désactivé et
indiquer les erreurs au propriétaire. La lecture conserve la définition
enregistrée pour permettre sa correction.

### Responsabilités et dépendances proposées

| Partie                                        | Responsabilité                                                                                                                                                                                                                                              | Dépendances                                                                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| API de `workflows` et de `runs`               | Contrôler l'accès, lire l'identité de la session et limiter les opérations aux ressources du propriétaire. Traduire les résultats en réponses HTTP.                                                                                                         | Garde global et `@CurrentSession()` de l'[ADR-007](ADR-007-local-login-sessions.md), services des domaines concernés. |
| Validation de `workflows`                     | Contrôler la forme avec le DTO, puis appliquer les mêmes règles métier à la création, à la modification et à la validation à blanc. Refuser avant écriture les identifiants dupliqués, les composants ou paramètres invalides et les références interdites. | Modèle v1 et descriptions des composants fournies par le registre.                                                    |
| `hooks`                                       | Planifier les vérifications des workflows actifs, détecter les occurrences et remettre au moteur les sorties du trigger pour un run identifié.                                                                                                              | Connecteurs pour la détection, persistance pour l'état des hooks et création du run, moteur pour l'exécution.         |
| Moteur                                        | Parcourir les réactions dans l'ordre, résoudre leurs entrées, évaluer la condition et exécuter la seule branche choisie. Transmettre le résultat de chaque étape à l'historique.                                                                            | Modèle v1 et interfaces TypeScript d'exécution des REActions et d'enregistrement des résultats.                       |
| `connectors`                                  | Déclarer les Actions, REActions, paramètres et sorties. Détecter les événements et exécuter les appels externes avec des délais bornés.                                                                                                                     | Configuration serveur et `ServiceConnectionsService` pour les autorisations déléguées.                                |
| Persistance de `workflows`, `hooks` et `runs` | Conserver la définition JSONB, les occurrences, les runs et leurs étapes. Restituer l'historique du propriétaire.                                                                                                                                           | `DatabaseService`, Drizzle et PostgreSQL 16, avec le rôle `area_server` au MVP.                                       |

Les modules NestJS assemblent les implémentations par injection de
dépendances et utilisent les providers exportés. Le moteur ne dépend
d'aucun décorateur NestJS, DTO HTTP, type Drizzle ou SDK fournisseur.
Il reçoit la définition, l'identité du run et du propriétaire ainsi que
les sorties du trigger. Le registre choisit le connecteur par identifiant
de composant. Le moteur ne relance pas la détection. Les adaptateurs
implémentent les interfaces du moteur. Le moteur ignore leur technologie.

La session AREA sert aux requêtes du client. L'exécution autonome utilise
le propriétaire enregistré, même après déconnexion du client. Le connecteur
lit les credentials nécessaires à l'appel via `ServiceConnectionsService.find()`.
Le chiffrement et le déchiffrement restent centralisés selon l'[ADR-006](ADR-006-chiffrement-des-jetons.md).
Les jetons, clés et URL de webhook restent hors des définitions, des
sorties publiées, des erreurs et des journaux.

### Points à confirmer en équipe

**Définition immuable pour un run.** Enregistrer un instantané de la
définition validée dès la création du run. Le moteur utilise cet
instantané du lancement de l'exécution jusqu'à la fin du run. Une
modification ultérieure affecte les prochains runs. Le champ `version`
identifie le format et ne distingue pas deux éditions du même workflow.
Une référence vers une révision immuable éviterait les copies, mais
imposerait de conserver et gérer ces révisions.

**Création atomique de l'occurrence et du run.** Enregistrer l'occurrence
et créer le run initial dans une même transaction. La contrainte d'unicité
empêche deux livraisons concurrentes de créer chacune un run pour le
même workflow. Si la transaction est annulée, l'occurrence reste à
traiter et le curseur ne doit pas avancer.
Avec deux écritures indépendantes, un arrêt entre les deux pourrait
laisser une occurrence déjà vue sans run. La détection précède la
transaction et les REActions s'exécutent après sa validation.

Le serveur peut s'arrêter après le commit de la transaction et avant
le lancement du moteur. H1 et H5 devront définir comment retrouver ce
run et lancer son exécution sans créer de second run. Cette reprise
concerne uniquement le lancement du moteur. La réexécution de REActions
déjà lancées relève d'ENG-RETRY. [Plan des hooks](../../Backend/tasks/HOOKS_TASKS.md)

**Visibilité des données.** La condition voit les sorties du trigger et
des réactions qui la précèdent. Chaque branche voit ces mêmes sorties et
celles de ses propres réactions antérieures. Une référence vers l'autre
branche ou une étape future est refusée à l'enregistrement. DF1 fixe les
types, la sérialisation, les conversions et les erreurs de substitution.
DF2 et DF3 raccordent les clés déclarées à la validation, DF4 et DF5 à
l'exécution. [Plan des données](../../Backend/tasks/DATA_FLOW_TASKS.md)

**Contrat des connecteurs.** CX-1 définit le registre, les descriptions
et les interfaces de détection et d'exécution. Le moteur et la validation
consultent ce registre. CX-2 en tire `/about.json`. Les métadonnées C2
décrivent les autorisations et ne suffisent pas à déclarer les sorties.
Les clés par instance du futur nœud IA restent à traiter avec AN-1.
[Plan des connecteurs](../../Backend/tasks/CONNECTOR.md)

### Exemple du MVP : NASA vers Discord

1. L'API valide et enregistre le workflow du propriétaire. Celui-ci
   choisit son salon Discord via C9, puis active le workflow.
2. À l'activation puis périodiquement, le hook sollicite le connecteur
   NASA. Celui-ci appelle l'API APOD avec la clé du serveur, sans
   autorisation de l'utilisateur. En cas d'échec, aucun run n'est créé.
   Pour une réponse valide, la date de l'APOD identifie l'occurrence
   pour ce workflow. Une date déjà traitée ne déclenche aucun nouveau run.
3. La persistance crée le run pour la nouvelle occurrence. Le moteur
   reçoit les sorties de `nasa_apod_published`. La condition
   `node_1` compare `{{ trigger.media_type }}` à `image`. Si la valeur
   est `image`, `node_2` envoie le titre et l'image. Pour toute autre
   valeur présente, `node_3` envoie le titre et le lien.
4. Le connecteur Discord exécute `discord_send_message` avec le webhook du propriétaire.
   L'historique indique la branche choisie, le résultat de l'envoi et
   l'étape non atteinte. Si `url` manque, l'étape échoue avant l'appel
   Discord. Si Discord refuse l'envoi, l'étape échoue et le run s'arrête.
   Si `media_type` manque, la condition échoue et aucune branche ne s'exécute.

[Scénario et cas d'échec](../../product/WORKFLOWS.md#6-scénarios-de-démonstration)

## Compromis et conséquences

L'instantané augmente le volume stocké. Enregistrer chaque étape permet
de retrouver la progression après un arrêt, au prix d'écritures
supplémentaires. ME7 doit conserver l'identifiant du workflow, les dates
et le statut du run, puis pour chaque étape son identifiant, son statut,
les sorties déclarées et, selon le cas, la branche ou l'erreur.

Le [contrat d'historique](../../../project/backend/openapi.yaml) prévoit
`running`, `succeeded` et `failed` pour le run. Une étape non exécutée
après un échec ou sur l'autre branche est `not_reached`. Une clé absente
produit `MISSING_KEY` avec son nom, sans substitution partielle. Les
erreurs des fournisseurs sont traduites en codes stables sans réponse
brute. Une étape en échec interrompt le run.

La déduplication empêche la création d'un second run initial pour la
même occurrence du même workflow. Elle ne rend pas
les effets externes idempotents. Discord peut accepter un message avant
une coupure qui empêche le serveur de recevoir la réponse. Un nouvel
envoi pourrait alors publier deux messages. Le MVP ne relance pas
automatiquement la REAction. Les reprises et leurs garanties dépendent
du fournisseur et relèvent d'[ENG-RETRY](../../features/FEATURE.md).

### Écarts OpenAPI et travaux restants

L'OpenAPI décrit encore `trigger` et une liste plate `nodes` avec
`branch: yes | no`. Elle autorise des paramètres libres et une valeur
`right` numérique ou booléenne. Le DTO v1 impose des paramètres et
opérandes en texte. Le champ `branch` de l'historique reste utile pour
indiquer le choix effectué pendant le run.

Le plan du MVP rattache l'alignement de la définition et des erreurs
à [#166](https://github.com/eric-faure-dunand/AREA/issues/166). Les types
générés du web et du mobile décrivent encore le format plat. Il reste à
raccorder la génération de l'OpenAPI serveur puis à régénérer ces types.

Le [contrat client](../../Frontend/WEB_API_NEEDS.md#63-erreurs-de-validation)
prévoit le champ fautif pour `400 VALIDATION_ERROR`. Le pipe actuel
renvoie un message générique. L'OpenAPI annonce `422 WORKFLOW_INVALID`
à la création. Cette réponse dépend de la validation métier à venir.
Les codes des identifiants dupliqués et des erreurs de type restent à
préciser. Le contrat doit aussi décrire le refus d'origine
`403 CSRF_ORIGIN_DENIED` sur le POST et la limite du corps HTTP
de 100 Kio (`413`).

Restent la validation ME3 à ME5 (#120), l'interpréteur ME6 et
l'historique ME7. ME5 dépend des validations ME3 et ME4, même
si le plan du sprint 4 prévoit de commencer l'exposition HTTP avant ME4.
ME9 dépend aussi des hooks, des connecteurs
NASA et Discord et de la connexion C9. Le [plan du MVP](../../management/MVP_PLAN_REVIEW.md#42-sprints-4-et-5)
prévoit ces travaux en plusieurs étapes.

## Résultat observé

Les [tests HTTP sur PostgreSQL](../../../project/backend/test/workflows/workflows.integration.ts)
de #349 vérifient la relecture des définitions du MVP, du Final, d'une
AREA et d'une chaîne de 500 réactions. Ils couvrent aussi l'isolation
entre comptes et le refus d'un corps mal formé sans écriture.
Les [tests de migration](../../../project/backend/test/db/schema.integration.ts)
vérifient la suppression en cascade pour le seul compte supprimé.

La liste, la modification, l'activation et la suppression par l'API
restent à livrer. Le serveur ne dispose encore ni des tables de runs
et d'étapes ni de l'interpréteur. Le scénario NASA vers Discord reste
à éprouver sur les deux branches, avec une occurrence répétée, une clé
absente et un échec du fournisseur. ME1 et AD-2 restent à confirmer
en équipe.
