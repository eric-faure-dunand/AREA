# Besoins du client web envers le serveur

> **Statut : liste de besoins de l'équipe web (Florent, Soha), à discuter avec Eric et Ana.** Ce document dit ce dont le client web a besoin pour avancer seul ; il ne décide pas comment le serveur est construit. Les noms de routes et les exemples JSON ne sont là que pour illustrer : le serveur choisit ses noms, ses formats et son implémentation, et l'OpenAPI qui en sortira (#164) sera le contrat que le web suivra.

## 1. Pourquoi ce document

Le client web et le serveur sont construits en parallèle. Pour que nous puissions avancer sans attendre chaque route, nous avons besoin de savoir **tôt** ce que le serveur exposera. Ce document regroupe, écran par écran, les données que le web doit afficher ou envoyer et les cas qu'il doit savoir distinguer.

Ce qui nous permettrait de travailler seuls :

| Demande | Pourquoi |
|---|---|
| Une description OpenAPI disponible tôt, même incomplète, puis tenue à jour | Le web génère ses types depuis elle : un changement est détecté à la compilation |
| Si possible, un **exemple** de réponse dans l'OpenAPI, erreurs comprises | Nous pouvons générer un serveur factice depuis l'OpenAPI (par exemple avec Prism) et développer avant que la route soit implémentée |
| Être prévenus (ou mis en relecture) quand une route utilisée par le web change | Pour adapter le web en même temps |

De notre côté, nous nous engageons à :

- ne passer que par le client généré depuis l'OpenAPI ;
- ne coder en dur aucun service, Action, REAction ou paramètre : tout vient du catalogue servi par le serveur ;
- laisser la validation qui fait foi au serveur : le web ne fait que des aides de saisie ;
- garder stables les pages web vers lesquelles le serveur redirige (section 8).

Chaque besoin porte une colonne **Quand** : **MVP** si le web en a besoin pour le 18/12 (hypothèses de [MVP_SCOPE.md](../management/MVP_SCOPE.md) : client web présent, workflow créé avec le builder), **Final** sinon.

## 2. Erreurs

Le web traduit tous ses messages en français et en anglais, et le serveur renvoie des codes que les clients traduisent ([ACCESSIBILITY_I18N_TASKS.md](tasks/ACCESSIBILITY_I18N_TASKS.md), section 2). Pour cela, il nous faut :

| Besoin | Pourquoi |
|---|---|
| Un **code stable** par cas d'erreur, listé dans l'OpenAPI pour chaque route | C'est ce que le web traduit et teste ; un message en texte libre ne peut pas être traduit |
| Une forme d'erreur **identique sur toutes les routes** | Une seule gestion des erreurs dans le web au lieu d'une par route |
| Pour un formulaire : le champ en cause | Afficher l'erreur sous le bon champ |
| Pour un workflow : le nœud et le paramètre en cause (section 6.3) | Afficher l'erreur sur le bon nœud du builder |
| Tous les problèmes en une fois quand c'est possible | Ne pas obliger l'utilisateur à corriger une erreur à la fois |

Exemple de forme qui nous conviendrait (le serveur peut en choisir une autre) :

```json
{ "code": "VALIDATION_ERROR", "details": [{ "field": "email", "rule": "EMAIL_INVALID" }] }
```

Le web distingue aussi les grandes familles par le statut HTTP : pas de session (pour renvoyer vers la connexion), ressource introuvable, conflit, erreur du serveur.

## 3. Comptes et session

### 3.1 Ce dont les écrans ont besoin

| Écran ou action | Le web envoie | Le web a besoin en retour | Cas à distinguer | Quand |
|---|---|---|---|---|
| Inscription | email, nom d'utilisateur, mot de passe, langue de l'interface (si l'email de confirmation doit être traduit, L11) | Confirmation que le compte est créé | Champ invalide (lequel) ; email déjà utilisé ; nom d'utilisateur déjà utilisé | MVP |
| Confirmation du compte | Le jeton reçu dans le lien de l'email | Succès ou échec | Lien invalide ; lien expiré | MVP |
| Renvoyer le lien de confirmation | email | Accusé de réception | — | MVP |
| Connexion locale | identifiant, mot de passe | Une session ouverte et l'utilisateur connecté | Identifiants incorrects ; compte non confirmé (pour proposer de renvoyer le lien) | MVP |
| Connexion avec un fournisseur externe (OIDC) | — | Une adresse où envoyer le navigateur, puis un retour sur une page web (section 8) | Succès ; échec ; « un compte existe déjà avec cet email » (règle de la section 3 d'[ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md)) | MVP si OIDC est au MVP (Q5 de MVP_SCOPE) |
| Bouton « Se connecter avec … » | — | La liste des fournisseurs disponibles, si le serveur peut l'exposer ; sinon nous affichons Google | — | MVP |
| Au chargement de l'application | — | Savoir si une session est ouverte, et l'utilisateur courant (email, nom d'utilisateur, fournisseurs liés) | Pas de session | MVP |
| Session expirée pendant l'utilisation | — | Un moyen de prolonger la session sans redemander le mot de passe, s'il existe | Prolongation impossible : retour à la connexion | MVP |
| Déconnexion | — | Fin de la session | — | MVP |
| Paramètres du compte (U13, Soha) | — | Lier et retirer un fournisseur externe | Fournisseur déjà lié à un autre compte ; dernier moyen de connexion (retrait refusé) | Final |

### 3.2 Session dans le navigateur : notre besoin et nos questions

Côté web, la tâche WC6 demande qu'**aucun jeton de session ne soit lisible par le JavaScript de la page**, ni présent dans l'adresse ou dans les journaux. La façon habituelle d'y arriver est un cookie `HttpOnly` posé par le serveur. Le mobile, lui, a besoin des jetons eux-mêmes ([PropositionArchi_Hilal.md](../architecture/proposals/PropositionArchi_Hilal.md), section 5).

Questions :

1. Le serveur peut-il poser la session du web dans un cookie `HttpOnly`, tout en donnant les jetons au mobile ? Si oui, comment le web doit-il se signaler (un champ, un en-tête, une route différente) ?
2. Avec un cookie, le serveur voudra sans doute une protection contre les requêtes forgées (CSRF). Le web peut envoyer ce qui sera demandé : un en-tête particulier, un jeton lu dans une réponse, etc. Que préférez-vous ?
3. Comment le web prolonge-t-il la session : une route à appeler après une réponse « pas de session », ou autre chose ?

## 4. Catalogue (`about.json`)

Le catalogue sert à presque tout le builder (WC7, WB3, WB5, WB6, WB7) et à l'écran des services (C11). Voici les informations dont le web a besoin pour **ne rien coder en dur** :

| Information | Pourquoi le web en a besoin | Quand |
|---|---|---|
| Services, avec leurs Actions et REActions (identifiant, nom, description) | Les listes de choix du builder et de l'écran des services | MVP |
| **Noms et descriptions en français et en anglais** | Le parcours « inscription → création d'une AREA » doit exister en deux langues, et ces noms s'y affichent. Sinon, le web devrait garder sa propre traduction de chaque Action, donc une copie du catalogue | MVP |
| Pour chaque service : faut-il le connecter (OAuth2) ou non (NASA, Météo) | Afficher ou non « Connecter » et prévenir dans le builder qu'un service n'est pas connecté | MVP |
| Pour chaque paramètre : nom, libellé (deux langues), obligatoire ou non, type | Construire le formulaire : champ sur une ligne, texte long, nombre, oui/non, liste de valeurs, adresse, durée… | MVP |
| Pour chaque paramètre : valeur par défaut, valeurs possibles, limites (longueur, minimum, maximum) quand il y en a | Aides de saisie avant l'envoi (le serveur revalide de toute façon) | MVP si disponible, sinon Final |
| Pour chaque paramètre : peut-il contenir une donnée `{{ … }}` ? | Proposer ou non « Insérer une donnée » (par exemple, sans doute pas pour le dépôt surveillé d'un trigger) | MVP |
| Pour chaque Action et REAction : les clés publiées, avec leur type et un libellé | Lister les données des nœuds antérieurs (WB7) et la valeur testée par la condition (WB6) | MVP |
| Les opérateurs de condition, avec un libellé et les types auxquels ils s'appliquent | Ne proposer que les opérateurs valides pour la valeur testée, sans coder la liste dans le web | MVP |
| Une version du catalogue | Le sujet demande un schéma versionnable ; le web peut ainsi détecter un changement de format | MVP |

Si une de ces informations n'est pas prévue côté serveur, nous aimerions le savoir tôt : le web devra alors la compléter lui-même, ce que nous voulons éviter.

## 5. Services de l'utilisateur (C11, Soha)

| Écran ou action | Le web a besoin | Cas à distinguer | Quand |
|---|---|---|---|
| Liste des services | Pour chaque service : son état pour l'utilisateur (connecté, non connecté, à reconnecter, aucune connexion nécessaire) et, si possible, un nom lisible du compte ou du salon connecté | — | MVP |
| Bouton « Connecter » | Une adresse vers laquelle envoyer le navigateur (le déroulé avec ticket à usage unique de [SERVICE_SUBSCRIPTION_TASKS.md](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md), tâche C6, nous convient), puis un retour sur une page web (section 8) | Succès ; refus de l'utilisateur chez le fournisseur ; échec | MVP (Discord) |
| Bouton « Déconnecter » | Une action de déconnexion | — | Final |

Question : que deviennent les workflows actifs quand un service est déconnecté ou passe « à reconnecter » ? Le web doit l'afficher (dans la liste des workflows et dans le builder), il a donc besoin de savoir quel état ou quel motif il recevra.

## 6. Workflows

### 6.1 Format d'une définition

Le format est une décision du serveur (tâche ME1 : ADR du moteur). Le builder s'adaptera à celui qui sera retenu. Pour pouvoir le construire, il a besoin que ce format permette :

| Besoin | Pourquoi |
|---|---|
| D'identifier chaque nœud par un identifiant **stable**, conservé tel quel d'un enregistrement à l'autre | Les références `{{ node_3.event_url }}` saisies par l'utilisateur en dépendent |
| De savoir **qui crée ces identifiants** (le web ou le serveur) | Le builder en a besoin dès qu'une réaction est ajoutée, avant tout enregistrement, pour proposer ses clés aux nœuds suivants |
| De représenter le trigger, la chaîne de réactions, une condition et ses deux branches, une branche vide, et autant de réactions que voulu | C'est ce que le builder édite ([WORKFLOWS.md](../product/WORKFLOWS.md)) |
| De savoir sous quelle forme envoyer la valeur d'un paramètre, en particulier un nombre qui contient une référence (`{{ trigger.pr_number }}`) | Le builder doit produire exactement ce que le serveur attend |

Nous aimerions connaître ce format **dès le début du Sprint 2** (07/12), même provisoire : le modèle côté web (WB2) en dépend. À titre d'information, le prototype du builder utilise le modèle de [poc/frontend/shared/builder/workflow.ts](../../poc/frontend/shared/builder/workflow.ts) ; il sera adapté au format du serveur, pas l'inverse.

### 6.2 Ce dont les écrans ont besoin

| Écran ou action | Le web a besoin | Cas à distinguer | Quand |
|---|---|---|---|
| Liste des workflows (WC8, Soha) | Pour chaque workflow : nom, actif ou non, état et motif s'il est en pause, et si possible un résumé (trigger, nombre de réactions, dernière exécution) | — | MVP |
| Activer, désactiver (WC8) | Une action qui change l'état | L'activation est-elle refusée si un service nécessaire n'est pas connecté ? Si oui, lesquels manquent, pour proposer de les connecter | MVP |
| Supprimer (WC8) | Une action de suppression | — | MVP |
| Ouvrir dans le builder (WB2) | La définition complète et le nom | Workflow introuvable | MVP |
| Enregistrer un nouveau workflow, ou une modification (WB8, WB10) | Le résultat de la validation à l'enregistrement | Enregistré ; refusé, avec la liste des problèmes (section 6.3) | MVP |
| Vérifier sans enregistrer | Si le serveur peut exposer la validation seule, le builder peut signaler les erreurs avant l'enregistrement ; sinon il les montrera à l'enregistrement | — | Souhaitable |
| Dupliquer (WC9) | Rien de plus : le web relit puis enregistre une copie | — | Final |
| Modification concurrente (deux onglets) | Savoir si le serveur le détecte, et comment | — | Final |

### 6.3 Erreurs de validation d'un workflow

Le builder affiche chaque problème **sur le nœud fautif** (WB8). Pour chaque problème, il a besoin :

- du nœud concerné, ou de l'indication qu'il s'agit d'un problème global ;
- du paramètre concerné quand il y en a un ;
- d'un code qui dit quelle règle n'est pas respectée, pris dans une liste connue à l'avance pour être traduit.

Les cas que nous aimerions pouvoir distinguer, parce qu'ils appellent des messages différents pour l'utilisateur (la liste exacte et les noms des codes restent au serveur) :

| Famille | Cas |
|---|---|
| Structure | Trigger absent ou en double ; aucune réaction ; plus d'une condition ; condition dans une branche ; structure incohérente (nœud inconnu, cycle, branches qui se rejoignent) |
| Composants | Composant inconnu ; Action utilisée comme REAction ou l'inverse |
| Paramètres | Paramètre obligatoire manquant ; valeur invalide pour son type ; valeur trop longue |
| Données `{{ … }}` | Syntaxe incorrecte ; nœud inexistant ; nœud placé après ou dans l'autre branche ; clé non publiée par ce nœud ; donnée insérée dans un paramètre qui n'en accepte pas |
| Condition | Opérateur inconnu ; opérateur incompatible avec la valeur testée |

## 7. Historique des exécutions (WC10, Soha)

Le web en a besoin au **Final** ; le mobile en a besoin dès le **MVP** (M11 de [MOBILE_CLIENT_TASKS.md](tasks/MOBILE_CLIENT_TASKS.md)).

| Écran | Le web a besoin |
|---|---|
| Liste des exécutions d'un workflow | Date de début et de fin, résultat (en cours, réussie, échouée), et une façon d'obtenir les plus anciennes si la liste est longue |
| Détail d'une exécution | Pour chaque nœud : atteint ou non, réussi ou échoué, branche suivie pour la condition, données publiées, et en cas d'échec un code d'erreur traduisible (par exemple donnée manquante, avec le nom de la clé ; erreur du service ; service à reconnecter ; délai dépassé) |

Aucun jeton ni secret ne doit apparaître dans ces données, puisque le web les affiche.

## 8. Pages web vers lesquelles le serveur redirige

Ces pages appartiennent au web : nous gardons leurs chemins stables et le serveur peut s'y référer.

| Chemin web | Utilisé pour | Ce que la page sait lire (à ajuster selon ce que le serveur renvoie) |
|---|---|---|
| `/confirm` | Le lien de l'email de confirmation | Le jeton de confirmation |
| `/auth/callback` | Le retour d'une connexion OIDC | Succès, ou code d'erreur ; page à rouvrir ensuite |
| `/services` | Le retour de la connexion d'un service | Service connecté, ou code d'erreur |
| `/settings` | Le retour de la liaison d'un fournisseur au compte | Fournisseur lié, ou code d'erreur |

Pour la confirmation du compte, nous préférerions que le lien de l'email ouvre la page web `/confirm`, qui appelle ensuite le serveur : la page peut afficher le résultat dans la langue de l'utilisateur. Si le serveur préfère confirmer directement sur son propre lien, nous avons seulement besoin d'être redirigés vers une page web avec le résultat.

Questions : comment le serveur connaîtra-t-il l'adresse du web pour construire ces liens (variable d'environnement, autre) ? Faut-il que le web lui transmette la page où revenir après une connexion ?

## 9. Déploiement

Côté web (tâche D4, issue #112), nous prévoyons que le conteneur `web` (nginx) serve les fichiers statiques **et transmette au serveur les requêtes de l'API**, comme dans le PoC ([poc/frontend/shared/nginx.conf](../../poc/frontend/shared/nginx.conf)). Le navigateur ne parle alors qu'à une seule adresse : le web n'a pas besoin que le serveur ouvre CORS, et sa politique de sécurité (CSP) reste stricte.

Pour cela, il nous faut savoir :

1. Le nom du service et le port du serveur dans Docker Compose.
2. Les chemins de l'API à transmettre au serveur (tout ce qui commence par un préfixe commun, `about.json`, l'interface OpenAPI…).
3. Si cette organisation pose un problème côté serveur, par exemple pour les adresses de retour déclarées chez Google ou Discord, ou pour les cookies.

## 10. Quand en avons-nous besoin

Pour tenir le plan web ([WEB_CLIENT.md](tasks/WEB_CLIENT.md)), voici quand chaque élément nous débloque. Il suffit qu'il soit **décrit dans l'OpenAPI** pour que nous commencions avec un serveur factice ; l'implémentation réelle peut arriver plus tard.

| Élément | Débloque côté web | Idéalement décrit |
|---|---|---|
| Une première OpenAPI, même partielle, et la forme des erreurs | Le client généré et la gestion des erreurs (WC3) | Début du Sprint 2 (07/12) |
| Le format d'une définition de workflow | Le modèle du builder (WB2) | Début du Sprint 2 |
| La forme du catalogue | Le catalogue et les formulaires du builder (WC7, WB3, WB5, WB6, WB7) | Début du Sprint 2 |
| Inscription, confirmation, connexion, session | Les écrans de compte et la navigation (U12, WC4, WC6) | Milieu du Sprint 2 |
| Enregistrement et validation d'un workflow | L'enregistrement depuis le builder (WB8, WB10) | Fin du Sprint 2 |
| Liste, activation et suppression des workflows ; services de l'utilisateur | Le tableau de bord et l'écran des services (WC8, C11) | Début du Sprint 3 (14/12) |
| Historique des exécutions | WC10 | Final pour le web |

Si ces dates ne sont pas réalistes côté serveur, dites-le-nous : nous réorganiserons l'ordre des tâches web.

## 11. Récapitulatif des questions

| # | Question | Section |
|---|---|---|
| 1 | Comment le web reçoit-il sa session sans que le JavaScript puisse lire les jetons ? | 3.2 |
| 2 | Quelle protection contre les requêtes forgées le web doit-il respecter ? | 3.2 |
| 3 | Comment le web prolonge-t-il une session expirée ? | 3.2 |
| 4 | Le catalogue peut-il contenir les noms en français et en anglais, et les informations de paramètres listées ? | 4 |
| 5 | Que deviennent les workflows quand un service est déconnecté ou à reconnecter ? | 5 |
| 6 | Qui crée les identifiants des nœuds, et sous quelle forme envoyer les valeurs des paramètres ? | 6.1 |
| 7 | L'activation d'un workflow est-elle refusée si un service manque ? | 6.2 |
| 8 | La validation peut-elle être appelée sans enregistrer ? | 6.2 |
| 9 | Comment le serveur construit-il les liens vers les pages web ? | 8 |
| 10 | Nom, port et chemins du serveur pour le proxy du conteneur `web` | 9 |

## 12. Organisation de l'équipe web

Cette partie ne concerne que Florent et Soha.

### 12.1 Qui utilise quoi

| Besoin | Florent | Soha |
|---|---|---|
| Client généré, gestion commune des erreurs, conteneur web (WC3, D4) | ✔ | |
| Inscription, confirmation, connexion, OIDC, session (U12, WC6) | ✔ | |
| Navigation et pages protégées (WC4) | | ✔ |
| Catalogue (WC7) | | ✔ |
| Services de l'utilisateur (C11) | | ✔ |
| Modèle, structure et enregistrement d'un workflow, mapping des données (WB2, WB4, WB7, WB10) | ✔ | |
| Trigger, réactions, condition, erreurs de validation (WB3, WB5, WB6, WB8) | | ✔ |
| Liste, activation et suppression des workflows (WC8) | | ✔ |
| Historique (WC10), paramètres du compte (U13) | | ✔ |

### 12.2 Règles communes dans le code web

| Règle | Détail |
|---|---|
| Un seul point d'accès à l'API | Un module `api/` enveloppe le client généré ; aucun appel réseau ailleurs |
| Traductions des codes au même endroit | Les messages de tous les codes d'erreur et de validation sont dans les fichiers de traduction ; un code inconnu affiche un message générique sans casser la page |
| Pas de catalogue dans le code | Les tests utilisent un catalogue d'exemple rangé avec les tests |
| Chemins des pages stables | Ceux de la section 8 ne changent pas sans prévenir l'équipe serveur |
| Changement de l'OpenAPI | Celui ou celle qui régénère le client corrige les erreurs de compilation dans tout le web |
| Relecture croisée | Chaque PR web est relue par l'autre membre de l'équipe web (#168) |
