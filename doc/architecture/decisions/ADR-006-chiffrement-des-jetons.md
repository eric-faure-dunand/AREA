# ADR-006 : chiffrement applicatif des jetons tiers avec AES-256-GCM

- **Statut :** Proposée
- **Date / Sprint :** 13/12/2026, Sprint 3
- **Auteur :** Florent · **Relectrice :** Ana (stockage des connexions)
- **Tâches :** SC-2 ([FEATURE.md](../../features/FEATURE.md)), détail dans [SEC_CRYPTO.md](../../features/SEC_CRYPTO.md)

## Pourquoi cet ADR

Les jetons OAuth et les webhooks stockés pour les hooks donnent accès aux comptes des utilisateurs chez des services tiers. L'emplacement de la clé et le format du chiffré engagent le serveur, la persistance, les sauvegardes et le déploiement ; un changement après coup demande de rechiffrer toutes les données.

## Besoin

- Un dump de la base ne doit révéler aucun jeton utilisable (critères c1 et c2 de SEC-CRYPTO).
- La clé reste hors du code, du dépôt et de la base (c3), et peut changer sans perte (c5).
- Un jeton modifié en base est détecté et refusé (c6).

## Alternatives considérées

| Alternative | Pourquoi elle n'est pas retenue **pour ce projet** |
|---|---|
| Chiffrement dans PostgreSQL (`pgcrypto`) | La clé circulerait dans les requêtes SQL, donc potentiellement dans les journaux de la base ; la base verrait la clé |
| Chiffrement du disque ou de la base entière | Protège un disque volé, pas un dump logique : l'évaluateur lirait les jetons en clair dans la base |
| Coffre de secrets externe (par exemple HashiCorp Vault) | Un service de plus à déployer, sécuriser et sauvegarder pour une équipe de cinq sur quelques semaines |
| Bibliothèque externe (libsodium, XChaCha20-Poly1305) | Équivalente en sécurité, mais ajoute une dépendance alors que `node:crypto` couvre le besoin |

## Preuves

À produire avec SC-3 : dump « avant » et « après », altération d'un octet refusée ([SEC_CRYPTO.md](../../features/SEC_CRYPTO.md) §4).

## Décision

- Chiffrement **applicatif** dans le serveur, par un service unique, avec AES-256-GCM de `node:crypto`, un nonce aléatoire de 96 bits par chiffrement et des données associées `<user_id>:<service_id>`.
- Format stocké : `v1:<identifiant de clé>:<nonce>:<chiffré>:<tag>` (base64url).
- Clés fournies par variables d'environnement (`TOKEN_ENCRYPTION_KEYS`, `TOKEN_ENCRYPTION_ACTIVE_KEY`), jamais en base ni dans le dépôt.

## Compromis et conséquences

- L'équipe gère elle-même la clé : sa perte rend les jetons illisibles (les utilisateurs doivent reconnecter leurs services) ; sa fuite avec un dump les expose.
- Une commande de rechiffrement est nécessaire pour la rotation (SC-5).
- Les jetons ne sont plus interrogeables par leur valeur en SQL, ce dont le produit n'a pas besoin.
- Les sauvegardes (SYS-BACKUP) contiennent des jetons déjà chiffrés.

## Résultat observé

À compléter après SC-3 et SC-4.
