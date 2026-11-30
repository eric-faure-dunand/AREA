# Question architecturale — Reprises et idempotence (Ana)

- **Statut :** à étudier
- **Milestone :** Plan
- **Issue :** #28
- **Feature concernée :** ENG-RETRY

## 1. Question architecturale

Comment concevoir un moteur de workflows capable de reprendre une REAction après un échec, sans produire plusieurs fois le même effet de bord, notamment après un redémarrage du serveur ?

## 2. Contexte et besoin

Le moteur de workflows doit exécuter des REActions qui interagissent avec des services externes. Ces services peuvent être temporairement indisponibles ou provoquer des erreurs réseau.

Cependant, une erreur ne signifie pas nécessairement que la REAction n'a pas été exécutée.

Par exemple, lors de l'envoi d'un message sur Discord, le service peut recevoir et publier le message alors que notre serveur ne reçoit pas la confirmation. Si le moteur relance automatiquement la REAction, le message risque d'être envoyé plusieurs fois.

Le besoin est donc de permettre la reprise après une erreur transitoire tout en limitant les doublons et en conservant un état cohérent des exécutions.

Cette problématique concerne directement la feature ENG-RETRY et le modèle de persistance du moteur de workflows.

## 3. Alternatives à étudier

| Solution | Avantages | Inconvénients |
|---|---|---|
| Reprises simples sans persistance | Facile à mettre en place, peu de dépendances | Risque de doublons et perte de l'état après un redémarrage |
| Persistance des étapes et clés d'idempotence | Conservation de l'état, traçabilité et protection contre certains doublons | Complexité supplémentaire et dépendance aux capacités des services tiers |
| File de tâches avec broker et workers | Gestion des tâches en attente et reprise après un arrêt des workers | Infrastructure supplémentaire, ne garantit pas à elle seule l'absence de doublons |

## 4. Proposition initiale

La solution que je souhaite étudier en priorité repose sur la persistance des étapes d'exécution et l'utilisation de clés d'idempotence.

Elle s'appuie sur le modèle de données proposé dans l'architecture actuelle, notamment les tables `runs` et `run_steps`.

Les éléments à étudier sont :

- la conservation du statut de chaque étape en base de données ;
- l'identification unique d'une exécution logique de REAction ;
- un nombre maximal de reprises configurable ;
- des délais croissants entre les tentatives (backoff) ;
- la distinction entre les erreurs temporaires et définitives ;
- la conservation des exécutions ayant épuisé leurs tentatives dans un `dead letter store` ;
- le rejeu d'une exécution après résolution de la cause de l'échec.

Cette proposition ne nécessite pas obligatoirement de broker, conformément aux critères de la feature ENG-RETRY.

Le choix définitif sera effectué après expérimentation et validation avec le groupe.

## 5. Preuve de concept (POC)

Afin de vérifier la pertinence de cette proposition, je souhaite mettre en place un POC avec un service externe simulé permettant de provoquer différents types d'erreurs.

| Scénario | Résultat attendu |
|---|---|
| Erreur temporaire du service | La REAction est relancée et finit par réussir |
| Effet de bord réalisé avant une erreur réseau | Aucun doublon lorsque le service permet l'idempotence |
| Redémarrage du serveur pendant une exécution | L'état de l'exécution est conservé |
| Épuisement du nombre de tentatives | L'exécution est conservée dans le dead letter store |
| Rejeu après résolution de l'erreur | L'exécution peut reprendre sans répéter les effets déjà confirmés |

Les observations porteront sur le nombre de tentatives, les délais, les états enregistrés et le nombre réel d'effets de bord produits.

## 6. Compromis et limites

La persistance des étapes ajoute des opérations en base de données et rend le moteur plus complexe.

De plus, une clé d'idempotence interne ne suffit pas à garantir l'absence de doublons auprès de tous les services externes. Cette garantie dépend également des mécanismes proposés par chaque API.

Il faudra donc étudier les possibilités d'idempotence des différents connecteurs et définir un comportement adapté lorsque le résultat d'une REAction est incertain.

## 7. Contribution personnelle et défense finale

Cette étude me permettra de contribuer à la conception du moteur de workflows, à son modèle de persistance et à l'implémentation de la feature ENG-RETRY.

Pour la défense finale, je devrai être capable de présenter :

- le besoin initial ;
- les alternatives étudiées ;
- les résultats du POC ;
- la décision architecturale retenue ;
- les compromis et limites de cette décision ;
- les résultats observés après implémentation.

La décision et les résultats seront complétés au cours du projet en fonction des expérimentations réalisées.