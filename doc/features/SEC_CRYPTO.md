# SEC-CRYPTO : chiffrement au repos

- **Responsable :** Florent · **Suppléante :** Ana
- **Décision :** [ADR-006](../architecture/decisions/ADR-006-chiffrement-des-jetons.md)
- **Code :** [src/credentialEncryption](../../project/backend/src/credentialEncryption), branché dans [serviceConnections.service.ts](../../project/backend/src/serviceConnections/serviceConnections.service.ts)
- **Suivi :** [#144](https://github.com/eric-faure-dunand/AREA/issues/144)

## 1. Critères et avancement

| Critère (catalogue) | Tâches | État au 27/12 |
|---|---|---|
| c1. Montrer ce qu'un dump exposait avant le chiffrement et identifier les données sensibles | SC-1 | Fait : inventaire (section 2), dump avant et après (section 4) |
| c2. Credentials tiers chiffrés avec un chiffrement authentifié, chiffré lisible en base | SC-2, SC-3 | Fait : AES-256-GCM dans la persistance (C8) |
| c3. Clé hors du code, du dépôt et de la base, approvisionnement documenté | SC-4 | Fait : variables d'environnement, [README du serveur](../../project/backend/README.md#chiffrement-des-credentials-c8) |
| c4. Aucun credential, en clair ou chiffré, dans les journaux d'un run complet | SC-7 | Vérifié sur le stockage et la rotation ; run complet à vérifier après le moteur |
| c5. Rotation de clé documentée, sort des données chiffrées avec l'ancienne clé | SC-5 | Fait : procédure et commande dans le [README du serveur](../../project/backend/README.md#chiffrement-des-credentials-c8) |
| c6. Credential altéré détecté et refusé quand l'évaluateur modifie un octet | SC-6 | Fait : testé en unitaire et sur PostgreSQL |

## 2. SC-1 : inventaire des données sensibles

| Donnée | Table | Sans protection, un dump révèle | Protection |
|---|---|---|---|
| Jetons d'accès et de rafraîchissement des services | `service_connections` | Un accès aux comptes Google, GitHub et autres des utilisateurs, utilisable hors d'AREA | **Chiffrement authentifié (SEC-CRYPTO)** |
| URL du webhook Discord | `service_connections` | Le droit de publier dans le salon de l'utilisateur | **Chiffrement authentifié (SEC-CRYPTO)** |
| Mot de passe | `users.password_hash` | — | Hash Argon2id (U4) |
| Jeton de rafraîchissement de session | `session_refresh_tokens.token_hash` | — | Empreinte SHA-256, jamais le jeton (U6) |
| Jeton de confirmation de compte | `account_confirmation_tokens.token_hash` | — | Empreinte SHA-256, jamais le jeton (U5) |
| E-mail, nom d'utilisateur, `sub` OIDC | `users`, `external_identities` | Des données personnelles, sans accès à un compte | Hors périmètre (base sur un réseau interne, sans port publié) |
| Secrets de l'application (OAuth, clés de signature et de chiffrement) | aucune | — | Variables d'environnement, jamais en base (SEC-1) |

## 3. SC-2 à SC-4 : conception et mise en place

Résumé de l'[ADR-006](../architecture/decisions/ADR-006-chiffrement-des-jetons.md) :

- AES-256-GCM de `node:crypto`, nonce de 96 bits tiré à chaque chiffrement.
- Format `v1:<identifiant de clé>:<nonce>:<chiffré>:<tag>` en base64url.
- Données associées : version, clé, colonne, compte et service ; un chiffré
  déplacé vers une autre ligne ou colonne est refusé.
- Seul `ServiceConnectionsService` chiffre et déchiffre. Une valeur illisible
  passe la connexion à `reconnect_required`.
- Clés : `TOKEN_ENCRYPTION_KEYS` et `TOKEN_ENCRYPTION_ACTIVE_KEY`, transmises
  au serveur par [docker-compose.yml](../../docker-compose.yml) depuis `.env`.

## 4. Note de preuve (format « Security Evidence »)

Une seule commande rejoue toute la preuve, depuis la racine, avec Docker et Node.js. Elle utilise sa propre stack et des données factices, puis supprime tout :

```sh
sh test/testSecCrypto.sh
```

### Affirmation

Un dump de la base ne révèle aucun credential tiers utilisable, et un credential modifié en base est refusé.

### Scénario d'attaque

L'attaquant obtient un dump de PostgreSQL : sauvegarde volée ou accès en lecture à la base. Il cherche les jetons OAuth et les webhooks de `service_connections`. Sans protection, il peut agir sur les comptes tiers des utilisateurs, hors d'AREA.

### Observation sans protection

Étape 1 du script : le jeton est écrit tel quel dans la colonne, puis la table est exportée avec `pg_dump`. Le 27/12, le jeton est lisible (extrait) :

```sql
INSERT INTO public.service_connections (…, access_token_encrypted, …)
VALUES (…, 'jeton-factice-ya29-visible-dans-un-dump', …);
```

Cet état est reproduit en SQL : la table a été créée avant le chiffrement (C4), mais aucun vrai jeton n'y a été enregistré en clair.

### Protection

Chiffrement authentifié AES-256-GCM dans [credentialEncryption.service.ts](../../project/backend/src/credentialEncryption/credentialEncryption.service.ts), appelé par `ServiceConnectionsService`, seul accès à la table. La clé vient de l'environnement, jamais de la base.

### Vérification

La même attaque, rejouée sur le serveur protégé le 27/12 :

| Étape du script | Résultat observé |
|---|---|
| 2. Même jeton enregistré par le serveur, même `pg_dump` | Le dump contient `v1:k1:…`, le jeton n'y est plus ; le serveur le relit |
| 3. Un octet du chiffré modifié en base | `CredentialDecryptionError`, la connexion passe à `reconnect_required` |
| 4. Nouvelle clé `k2`, rechiffrement, retrait de `k1` | Le dump contient `v1:k2:…` ; le jeton est relu avec `k2` seule |
| Journaux du serveur et de la base pendant le script | Ni jeton, ni chiffré, ni clé |

### Limites

- Un attaquant qui obtient le dump **et** la clé lit les credentials. Un ancien dump reste lisible avec l'ancienne clé, même après une rotation.
- Un serveur compromis en cours d'exécution voit les credentials déchiffrés.
- Le service connecté, les dates, les portées et le libellé du compte restent lisibles dans le dump.
- Les journaux d'un run complet d'AREA (c4) restent à vérifier : le moteur n'est pas livré.

## 5. Dépendances

| Point | Avec qui |
|---|---|
| C5 appelle `replace()` avec les credentials en clair reçus du fournisseur, puis le moteur les relit par `find()` | Eric |
| Les clés doivent être fournies au serveur en ligne, comme `SESSION_SIGNING_KEY` | Équipe serveur |
| Les sauvegardes contiennent les credentials chiffrés ; la clé ne doit pas être sauvegardée avec la base (SB-6) | Hilal |
