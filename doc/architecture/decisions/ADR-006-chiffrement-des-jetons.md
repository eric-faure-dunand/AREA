# ADR-006 : chiffrement applicatif des credentials avec AES-256-GCM

- Statut : Acceptée pour C8
- Date / Sprint : 26/12/2026, milestone Final
- Auteur(s) : Florent
- Tâches : SC-2, SC-3 et SC-4 de [FEATURE.md](../../features/FEATURE.md), C8 de [SERVICE_SUBSCRIPTION_TASKS.md](../../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md), détail dans [SEC_CRYPTO.md](../../features/SEC_CRYPTO.md)

## Pourquoi cet ADR

Les jetons OAuth et les webhooks stockés dans `service_connections` donnent
accès aux comptes des utilisateurs chez des services tiers. Le format du
chiffré et l'emplacement de la clé engagent le serveur, la persistance, les
sauvegardes et le déploiement : les changer après coup demande de rechiffrer
toutes les données.

## Besoin

- Un dump de la base ne révèle aucun credential utilisable (critères c1 et c2
  de SEC-CRYPTO).
- La clé reste hors du code, du dépôt et de la base (c3), et peut changer sans
  perte (c5).
- Un credential modifié en base est détecté et refusé (c6).

## Alternatives considérées

| Alternative | Pourquoi elle n'est pas retenue **pour ce projet** |
|---|---|
| Chiffrement dans PostgreSQL (`pgcrypto`) | La clé circulerait dans les requêtes SQL, donc potentiellement dans les journaux de la base ; la base verrait la clé |
| Chiffrement du disque ou de la base entière | Protège un disque volé, pas un dump logique : l'évaluateur lirait les jetons en clair |
| Coffre de secrets externe (par exemple HashiCorp Vault) | Un service de plus à déployer, sécuriser et sauvegarder pour une équipe de cinq |
| Bibliothèque externe (libsodium, XChaCha20-Poly1305) | Sécurité équivalente, mais une dépendance de plus alors que `node:crypto` couvre le besoin |
| Chiffrement par l'appelant (C5) avant `replace()` | Chaque connecteur devrait penser à chiffrer : un oubli stockerait un jeton en clair sans erreur |

## Preuves

Les tests unitaires de
[credentialEncryption.service.spec.ts](../../../project/backend/test/credentialEncryption/credentialEncryption.service.spec.ts)
et le test d'intégration PostgreSQL
[serviceConnections.integration.ts](../../../project/backend/test/serviceConnections/serviceConnections.integration.ts)
vérifient le format, le refus des valeurs altérées et l'absence de clair en
base.

## Décision

- Chiffrement **applicatif** avec AES-256-GCM de `node:crypto`, un nonce
  aléatoire de 96 bits et un tag de 128 bits par valeur.
- Format stocké : `v1:<identifiant de clé>:<nonce>:<chiffré>:<tag>`, en
  base64url.
- Données associées : version, identifiant de clé, colonne, compte et service.
  Un chiffré recopié vers une autre ligne ou une autre colonne est refusé.
- **Point d'accès unique** : `ServiceConnectionsService` chiffre dans
  `replace()` et déchiffre dans `find()`. Les appelants ne manipulent que des
  valeurs en clair, la forme chiffrée ne sort pas de la persistance.
- Clés fournies par `TOKEN_ENCRYPTION_KEYS` (liste `identifiant:clé`) et
  `TOKEN_ENCRYPTION_ACTIVE_KEY`, jamais en base ni dans le dépôt. Une clé
  absente ou invalide refuse l'opération (`INTERNAL_ERROR`) sans empêcher le
  serveur de démarrer, comme `SESSION_SIGNING_KEY`.
- Une valeur illisible passe la connexion à `reconnect_required` et lève
  `CredentialDecryptionError`, sans valeur dans le message.

## Compromis et conséquences

- L'équipe gère la clé : sa perte rend les credentials illisibles et les
  utilisateurs doivent reconnecter leurs services ; sa fuite avec un dump les
  expose.
- La rotation demande de rechiffrer les anciennes valeurs
  (`npm run credentials:rotate`) avant de retirer l'ancienne clé.
- Les credentials ne sont plus interrogeables par leur valeur en SQL, ce dont
  le produit n'a pas besoin.
- C5 appelle `replace()` avec les valeurs reçues du fournisseur, sans
  chiffrer lui-même.
- Les sauvegardes (SYS-BACKUP) contiennent des valeurs déjà chiffrées, tant
  que la clé n'est pas sauvegardée avec la base.

## Résultat observé

Le 26/12/2026, 166 tests unitaires ont réussi, dont 27 sur le chiffrement :
format, nonce différent à chaque appel, octet modifié dans le nonce, le chiffré
ou le tag, identifiant de clé modifié, chiffré recopié vers un autre compte,
service ou colonne, mauvaise clé, rotation et configurations invalides.

Sur PostgreSQL 16, les 6 tests de `serviceConnections.integration.ts` ont
réussi. `SELECT * FROM service_connections` ne contient aucune des valeurs
écrites, seulement des chaînes `v1:k1:…`. Un octet modifié directement en base
est refusé par `find()` et la connexion passe à `reconnect_required`.
