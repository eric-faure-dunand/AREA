# DF1 : contrat des données entre les nœuds d'un workflow

- Statut : Proposé, à valider avec Eric
- Date : 29/12/2026
- Responsables : Ana et Eric
- Références : [ADR-008](../architecture/decisions/ADR-008-workflow-engine.md), [plan DF1 à DF7](tasks/DATA_FLOW_TASKS.md), [#127](https://github.com/eric-faure-dunand/AREA/issues/127)

## 1. Règles existantes

Le [modèle v1](../../project/backend/src/workflows/workflowDefinition.ts)
conserve les paramètres et les deux opérandes de la condition sous forme
de chaînes. Une référence vise une clé déclarée par un nœud antérieur.
Une clé absente à l'exécution fait échouer l'étape et arrête le run.
La substitution ne doit jamais exécuter de code.
[Règles d'assemblage](../product/WORKFLOWS.md#4-règles-dassemblage)

Le [contrat client](../Frontend/WEB_API_NEEDS.md#4-catalogue--get-aboutjson)
distingue les types des sorties et ceux des paramètres. Les déclarations
des connecteurs enregistrés seront la source commune de la validation,
du moteur et de `GET /about.json`. Les exemples ci-dessous illustrent le
contrat. Les clés et les types de chaque composant seront confirmés en DF2.

Les sections suivantes proposent les règles à valider avec Eric. Elles
conservent la forme v1 et précisent les contrôles à ajouter après le DTO.

## 2. Valeurs publiées et représentation JSON

Une Action ou une REAction publie un objet `outputs` par étape. Chaque
propriété correspond à une clé déclarée dans `publishes`. Le moteur
associe cet objet à l'identifiant du nœud dans le run courant.

| Type déclaré | Représentation JSON              | Exemple           |
| ------------ | -------------------------------- | ----------------- |
| `string`     | Chaîne, y compris la chaîne vide | `"image"`, `""`   |
| `number`     | Nombre fini, sans guillemets     | `42`, `-1.5`, `0` |
| `boolean`    | Booléen, sans guillemets         | `true`, `false`   |

Le moteur vérifie que l'objet possède la clé en propre. Les valeurs `0`,
`false` et `""` sont présentes et conservent leur type.

Une valeur `null`, un tableau, un objet ou un nombre non fini est
incompatible. Le connecteur contrôle le type déclaré avant sérialisation,
car JSON convertirait notamment `NaN` et `Infinity` en `null`.
Un identifiant opaque reste une chaîne pour préserver ses chiffres.
Les dates et URL sont des chaînes au format déclaré par le connecteur.
Les sorties et l'historique excluent les credentials et les réponses
brutes des fournisseurs.

## 3. Références et visibilité

Une référence contient un identifiant de nœud, un point et une clé.
Les formes `{{ trigger.title }}` et `{{ node_3.event_url }}` suivent
les identifiants du modèle v1. Le numéro de `node_N` est un entier
positif sans zéro initial. Les espaces et tabulations autour du chemin
sont facultatifs. La clé correspond exactement à la déclaration, casse
comprise. Pour les clés ordinaires, la forme proposée est
`[A-Za-z_][A-Za-z0-9_]*`.

Les chemins imbriqués, les appels et les expressions sont refusés.
Un délimiteur isolé ou une référence incomplète est une erreur.
Pour écrire les délimiteurs littéralement, le texte utilise `\{{`
et `\}}`. Une double barre oblique inverse représente une barre
oblique inverse. Les autres barres obliques inverses restent telles
quelles. Ces échappements s'appliquent au texte après lecture du JSON.
La syntaxe du builder reste à valider avec Florent.

| Nœud consommateur                 | Sorties visibles                                                        |
| --------------------------------- | ----------------------------------------------------------------------- |
| Trigger                           | Aucune                                                                  |
| Réaction de la chaîne commune     | Trigger et réactions précédentes de cette chaîne                        |
| Condition                         | Trigger et toutes les réactions de la chaîne commune                    |
| Réaction de `onTrue` ou `onFalse` | Trigger, réactions communes et réactions précédentes de la même branche |

L'ordre des tableaux détermine l'antériorité. Le numéro du nœud sert
uniquement à l'identifier. La condition choisit une branche et ne publie
aucune clé. Une référence au nœud courant, à une étape future ou à
l'autre branche est refusée, même si les deux branches utilisent le
même composant.

## 4. Paramètres et substitution

Le futur catalogue précise `acceptsReferences` pour chaque paramètre.
Si sa valeur est `false`, toute référence dans ce champ est refusée à
l'enregistrement, y compris au milieu d'un texte. Si elle vaut `true`,
le serveur vérifie aussi la visibilité, la clé et la compatibilité
du type. Les délimiteurs échappés sont du texte littéral. Ils restent
autorisés avec `acceptsReferences: false`. Un champ omis suit les
règles `required` et `default` du composant. Une valeur par défaut ne
remplace jamais une clé absente.

Le moteur parcourt une seule fois le texte original. Une référence
qui occupe tout le champ conserve le type publié. Tout texte autour
de la référence, même un espace, forme une chaîne composée. Celle-ci
peut contenir plusieurs références. Les chaînes sont insérées telles
quelles, les nombres et booléens selon leur représentation JSON.
Une valeur reçue qui contient elle-même `{{ trigger.url }}` reste du
texte. Le moteur ne la relit pas comme une référence.

| Chaîne JSON du paramètre    | Valeur publiée                     | Texte obtenu          |
| --------------------------- | ---------------------------------- | --------------------- |
| `"{{ trigger.title }}"`     | `title` vaut `"Lune"`              | `Lune`                |
| `"\\{{ trigger.title \\}}"` | Aucune valeur nécessaire           | `{{ trigger.title }}` |
| `"Photos\\\\Lune"`          | Aucune valeur nécessaire           | `Photos\Lune`         |
| `"{{ trigger.title }}"`     | `title` vaut `"{{ trigger.url }}"` | `{{ trigger.url }}`   |

Le connecteur applique les conversions et contraintes du paramètre
après résolution. Seuls les littéraux peuvent être convertis en
nombres ou booléens. Une référence qui publie `"42"` reste une chaîne
et ne convient donc pas à un paramètre `number`.

| Paramètre        | Littéral                                     | Référence seule                      | Texte composé                              |
| ---------------- | -------------------------------------------- | ------------------------------------ | ------------------------------------------ |
| `string`, `text` | Texte conservé                               | Scalaire rendu en texte              | Autorisé                                   |
| `number`         | Décimal fini, par exemple `"30"` ou `"-1.5"` | `number`                             | Refusé                                     |
| `boolean`        | `"true"` ou `"false"`                        | `boolean`                            | Refusé                                     |
| `enum`           | Valeur déclarée                              | `string` parmi les valeurs déclarées | Refusé                                     |
| `url`, `email`   | Chaîne au format attendu                     | `string` au format attendu           | Autorisé si le résultat respecte le format |
| `duration`       | Nombre dans l'unité déclarée                 | `number` dans cette unité            | Refusé                                     |

Le décimal accepte un signe moins facultatif, des chiffres et une
fraction facultative séparée par un point. Une chaîne vide, des espaces,
une virgule, une unité ou un exposant sont refusés. Les bornes, la
longueur et les formats sont contrôlés sur la valeur finale. CX-1 et
DF2 devront préciser l'unité des durées et les contraintes propres
aux composants. Le paramètre `duration_minutes` de l'exemple Final
exprime une durée en minutes.

Toutes les entrées de l'étape doivent être résolues et validées avant
un appel externe. Une erreur empêche l'appel entier, même si les
premières références ont été résolues.

## 5. Conditions

Les opérateurs reprennent la matrice du [catalogue attendu](../Frontend/WEB_API_NEEDS.md#4-catalogue--get-aboutjson).
Les deux valeurs comparées doivent avoir le même type.

| Opérateur      | `string` | `number` | `boolean` | Règle                                       |
| -------------- | -------- | -------- | --------- | ------------------------------------------- |
| `equals`       | Oui      | Oui      | Oui       | Égalité stricte                             |
| `contains`     | Oui      | Non      | Non       | Le texte de gauche contient celui de droite |
| `greater_than` | Non      | Oui      | Non       | Gauche strictement supérieure à droite      |
| `less_than`    | Non      | Oui      | Non       | Gauche strictement inférieure à droite      |

La comparaison des chaînes respecte la casse et les espaces. Un
opérande composé reste une chaîne même si le résultat ressemble à
un nombre. Par exemple, `1{{ trigger.pr_number }}` donne le texte `12`
si `pr_number` vaut `2`. Le serveur refuse donc cet opérande avec
`greater_than`. Seuls les littéraux sans référence peuvent être
convertis pour la comparaison. Deux références seules doivent
déclarer le même type. Avec une référence seule et un littéral, le
type déclaré de la référence détermine la conversion du littéral,
quel que soit son côté. Les conversions suivent les règles de la
section 4. Ainsi, si `trigger.pr_number` est numérique, la condition
`{{ trigger.pr_number }} greater_than "10"` compare deux nombres.

Avec deux littéraux, `equals` et `contains` travaillent sur le texte.
Les deux opérateurs d'ordre exigent deux décimaux. Cette règle évite
de deviner le type à partir du contenu d'une chaîne.

| Gauche    | Opérateur      | Droite    | Résultat                     |
| --------- | -------------- | --------- | ---------------------------- |
| `"01"`    | `equals`       | `"1"`     | Faux, les chaînes diffèrent  |
| `"10"`    | `greater_than` | `"2"`     | Vrai, comparaison numérique  |
| `"Image"` | `contains`     | `"image"` | Faux, casse différente       |
| `"true"`  | `equals`       | `"true"`  | Vrai, comparaison de chaînes |
| `"deux"`  | `less_than`    | `"10"`    | Refus à l'enregistrement     |

## 6. Erreurs

Le [DTO v1](../../project/backend/src/workflows/dto/workflowDefinition.dto.ts)
contrôle déjà la forme. Un paramètre JSON numérique ou un opérateur
inconnu entraîne `400 VALIDATION_ERROR`. Les contrôles métier ci-dessous
relèvent de ME3 à ME5. Ils doivent précéder l'écriture et s'appliquer
aussi à la validation à blanc.

### À l'enregistrement

Le [contrat client](../Frontend/WEB_API_NEEDS.md#63-erreurs-de-validation)
prévoit `422 WORKFLOW_INVALID` et un tableau `details`. Chaque problème
de référence identifie le nœud consommateur, le champ et la règle.

| Cas                                                               | Règle                     |
| ----------------------------------------------------------------- | ------------------------- |
| Syntaxe incorrecte                                                | `REFERENCE_MALFORMED`     |
| Nœud inconnu                                                      | `REFERENCE_UNKNOWN_NODE`  |
| Nœud courant ou étape future                                      | `REFERENCE_TO_LATER_NODE` |
| Étape de l'autre branche                                          | `REFERENCE_OTHER_BRANCH`  |
| Clé non déclarée                                                  | `REFERENCE_UNKNOWN_KEY`   |
| Référence interdite par le paramètre                              | `REFERENCE_NOT_ALLOWED`   |
| Paramètre ou type incompatible                                    | `PARAM_INVALID`           |
| Opérateur incompatible avec les types ou littéral non convertible | `OPERATOR_INVALID`        |

Exemple pour une référence de `node_4` vers une étape ultérieure.

```json
{
  "code": "WORKFLOW_INVALID",
  "message": "Invalid workflow",
  "details": [
    {
      "nodeId": "node_4",
      "field": "params.text",
      "rule": "REFERENCE_TO_LATER_NODE"
    }
  ]
}
```

### À l'exécution

**Clé absente.** Une clé déclarée peut manquer dans les sorties. Seule
une étape qui en a besoin échoue avec `MISSING_KEY` et le nom de la
clé, par exemple `{ "code": "MISSING_KEY", "key": "url" }`. Une clé
absente que le parcours ne consulte jamais ne bloque pas le run.

**Sortie incompatible.** Le nœud producteur échoue avec `INVALID_VALUE`
si une valeur présente ne respecte pas le type déclaré, même si aucune
étape ne la consulte. Le contrôle précède la persistance des sorties.
Par exemple, si le producteur publie `"42"` au lieu du nombre `42`,
il échoue avec
`{ "code": "INVALID_VALUE", "key": "pr_number", "expectedType": "number" }`.

**Entrée incompatible.** Une sortie valide peut produire une entrée
hors des contraintes du paramètre. Si le message Discord dépasse
`maxLength` après substitution, le nœud consommateur échoue avant
l'envoi. Le producteur conserve son succès et ses sorties.

Pour ces deux incompatibilités, la proposition est `INVALID_VALUE`
avec `expectedType` et la clé en cause si elle est identifiable.
Ce code et ce champ restent à ajouter au contrat d'historique.
L'[OpenAPI actuelle](../../project/backend/openapi.yaml) décrit déjà
`MISSING_KEY`, `SERVICE_ERROR`, `SERVICE_RECONNECT_REQUIRED` et
`TIMEOUT`. Les erreurs du fournisseur restent distinctes des erreurs
de résolution.

L'étape en échec et le run passent à `failed`. Les étapes non exécutées
restent `not_reached`. L'historique conserve les sorties des étapes
réussies et l'erreur expurgée, sans résultat partiel de l'étape en échec.

## 7. Exemples de workflows

Les [scénarios du projet](../product/WORKFLOWS.md#6-scénarios-de-démonstration)
et les [exemples du serveur](../../project/backend/test/workflows/workflowExamples.ts)
servent à vérifier la compatibilité avec la définition v1.

**NASA vers Discord.** Pour `nasa_apod_published`, la condition
`node_1` compare `{{ trigger.media_type }}` à `"image"` avec `equals`.
La branche `onTrue` transmet `{{ trigger.url }}` au paramètre
`image_url` de `node_2`. La branche `onFalse` insère
`{{ trigger.title }}` et `{{ trigger.url }}` dans le message de
`node_3`. Si `media_type` manque, la condition échoue. Si `url`
manque, la réaction choisie échoue avant tout envoi à Discord.

**GitHub vers Google Calendar.** Pour une review vers `prod`,
`node_3` crée l'événement. Avec `pr_number` publié comme nombre
`42`, le titre `Review PR #{{ trigger.pr_number }}` devient
`Review PR #42`. Dans le paramètre numérique de `node_4`, la
référence seule conserve le nombre `42`. Le commentaire GitHub de
`node_4` et le mail de `node_5` peuvent lire `{{ node_3.event_url }}`.
La branche opposée, `node_6`, ne peut pas utiliser cette clé.

## 8. Responsabilités et intégration

| Tâche      | Responsabilité                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| ME3        | Valider la structure, la présence d'une réaction et l'unicité des identifiants.                                    |
| CX-1       | Définir les interfaces et le registre des connecteurs, y compris les déclarations des paramètres et des sorties.   |
| DF2        | Confirmer les clés et types avec les responsables des connecteurs. CX-2 expose ces déclarations dans le catalogue. |
| ME4 et DF3 | Contrôler les opérateurs, les références et la compatibilité des types à l'enregistrement.                         |
| ME5        | Exposer la validation et ses erreurs dans l'API.                                                                   |
| DF4        | Résoudre les références en un passage et transmettre les entrées au connecteur.                                    |
| DF5 et ME7 | Arrêter le run sur erreur et conserver le résultat de chaque étape dans l'historique.                              |

Les [tâches du moteur](tasks/WORKFLOW_ENGINE_TASKS.md) et le
[plan des connecteurs](tasks/CONNECTOR.md) précisent les dépendances.
Les exemples du [catalogue produit](../product/ACTIONS_REACTIONS.md)
restent indicatifs. DF2 doit notamment confirmer la clé de probabilité
de pluie et la disponibilité de `message_url` pour Discord.
