# SEC-CRYPTO : chiffrement au repos

- **Responsable :** Florent · **Suppléante :** Ana
- **Décision :** [ADR-006](../architecture/decisions/ADR-006-chiffrement-des-jetons.md)
- **Code :** [src/credentialEncryption](../../project/backend/src/credentialEncryption), branché dans [serviceConnections.service.ts](../../project/backend/src/serviceConnections/serviceConnections.service.ts)
- **Suivi :** [#144](https://github.com/eric-faure-dunand/AREA/issues/144)

## 1. Critères et avancement

| Critère (catalogue) | Tâches | État au 26/12 |
|---|---|---|
| c1. Montrer ce qu'un dump exposait avant le chiffrement et identifier les données sensibles | SC-1 | Inventaire fait (section 2) ; dump « avant » à produire (section 4) |
| c2. Credentials tiers chiffrés avec un chiffrement authentifié, chiffré lisible en base | SC-2, SC-3 | Fait : AES-256-GCM dans la persistance (C8) |
| c3. Clé hors du code, du dépôt et de la base, approvisionnement documenté | SC-4 | Fait : variables d'environnement, [README du serveur](../../project/backend/README.md#chiffrement-des-credentials-c8) |
| c4. Aucun credential, en clair ou chiffré, dans les journaux d'un run complet | SC-7 | Final, après le moteur |
| c5. Rotation de clé documentée, sort des données chiffrées avec l'ancienne clé | SC-5 | Plusieurs clés acceptées ; commande de rechiffrement à faire |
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

| Rubrique | Contenu |
|---|---|
| Feature | SEC-CRYPTO |
| Affirmation | Un dump de la base ne révèle aucun credential tiers utilisable, et un credential modifié en base est refusé |
| Scénario d'attaque | L'attaquant obtient un dump de PostgreSQL (sauvegarde volée, accès en lecture à la base). Cible : `service_connections`. Impact sans protection : accès aux comptes tiers des utilisateurs |
| Reproduction | `sh test/db/testPostgres.sh` dans `project/backend` : le test « ne laisse aucun credential en clair dans la table » lit `SELECT * FROM service_connections`, le test « refuse un credential altéré en base » modifie un octet du chiffré |
| Preuve observée | Le 26/12 : aucune valeur écrite dans le résultat de la requête, seulement `v1:k1:…` ; l'octet modifié est refusé et la connexion passe à `reconnect_required` |
| Protection | Chiffrement authentifié dans [credentialEncryption.service.ts](../../project/backend/src/credentialEncryption/credentialEncryption.service.ts), clé hors base |
| À compléter | Dump « avant » sur la stack Docker Compose avec un credential factice (c1), journaux d'un run complet (c4), commande de rechiffrement (c5) |
| Limites | Un attaquant qui obtient le dump **et** la clé lit les credentials ; un serveur compromis en cours d'exécution les voit déchiffrés ; les métadonnées (service connecté, dates, portées, libellé du compte) restent lisibles |

## 5. Dépendances

| Point | Avec qui |
|---|---|
| C5 appelle `replace()` avec les credentials en clair reçus du fournisseur, puis le moteur les relit par `find()` | Eric |
| Les clés doivent être fournies au serveur en ligne, comme `SESSION_SIGNING_KEY` | Équipe serveur |
| Les sauvegardes contiennent les credentials chiffrés ; la clé ne doit pas être sauvegardée avec la base (SB-6) | Hilal |
