# SEC-CRYPTO : chiffrement au repos

- **Responsable :** Florent · **Suppléante :** Ana
- **Statut au MVP :** feature **non engagée** ([MVP_FEATURES.md](MVP_FEATURES.md)) ; avancement prévu : inventaire des données sensibles (SC-1), conception du chiffrement et de la clé (SC-2), premiers éléments de la note de preuve. Elle devient engagée si AI-NODE prend du retard (plan de secours de MVP_FEATURES.md §4).
- **Suivi :** [#144](https://github.com/eric-faure-dunand/AREA/issues/144)

## 1. Critères et avancement

| Critère (catalogue) | Tâches | État au 13/12 |
|---|---|---|
| c1. Montrer ce qu'un dump exposait avant le chiffrement et identifier les données sensibles | SC-1 | Inventaire fait (section 2) ; dump « avant » bloqué tant que la table des connexions n'existe pas (C4) |
| c2. Jetons tiers chiffrés avec un chiffrement authentifié, chiffré lisible en base | SC-2, SC-3 | Conçu (section 3, [ADR-006](../architecture/decisions/ADR-006-chiffrement-des-jetons.md)) |
| c3. Clé hors du code, du dépôt et de la base, approvisionnement documenté | SC-2, SC-4 | Conçu (section 3.3) |
| c4. Aucun jeton, en clair ou chiffré, dans les journaux d'un run complet | SC-7 | Final |
| c5. Rotation de clé documentée, sort des données chiffrées avec l'ancienne clé | SC-2, SC-5 | Conçu (section 3.4) |
| c6. Jeton altéré détecté et refusé quand l'évaluateur modifie un octet | SC-3, SC-6 | Conçu (section 3.5) |

## 2. SC-1 : inventaire des données sensibles

Établi d'après le modèle prévu ([PropositionArchi_Soha.md](../architecture/proposals/PropositionArchi_Soha.md) §4.5, [ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md), [SERVICE_SUBSCRIPTION_TASKS.md](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md)). « Sans protection » décrit ce qu'un dump de la base révélerait si la donnée était stockée telle quelle.

| Donnée | Table prévue | Sans protection, un dump révèle | Protection prévue | Plan |
|---|---|---|---|---|
| Jetons d'accès et de rafraîchissement des services (Google, GitHub, Instagram) | `service_connections` | Un accès aux boîtes mail, agendas, dépôts et comptes Instagram des utilisateurs, utilisable hors d'AREA | **Chiffrement authentifié (SEC-CRYPTO)** | SC-3 |
| Adresse du webhook Discord | `service_connections` | Le droit de publier dans le salon de l'utilisateur | **Chiffrement authentifié (SEC-CRYPTO)** | SC-3 |
| Mot de passe | `users` | — | Hash Argon2id, jamais le mot de passe | U4 |
| Jeton de rafraîchissement de session | à définir | La prise de contrôle d'une session AREA | À confirmer avec l'équipe serveur (question 1) | U7 |
| Jeton de confirmation de compte | à définir | La confirmation d'un compte d'autrui | À confirmer avec l'équipe serveur (question 1) | U5 |
| Adresse e-mail, nom d'utilisateur, identifiant `sub` du fournisseur OIDC | `users`, `external_identities` | Des données personnelles, sans accès à un compte | Hors périmètre de SEC-CRYPTO (base non exposée) | — |
| Données publiées par les étapes (titre de mail, extrait…) | `run_steps` | Des extraits de contenus des services | Hors périmètre ; jamais de jeton dans ces données (SC-7) | — |
| Clé d'API NASA, secrets OAuth de l'application | aucune | — | Variables d'environnement, jamais en base | SEC-1 |

**Dump « avant » (c1).** Dès que la table des connexions existe (C4), le dump est produit sur une base de démonstration contenant un faux jeton :

```bash
docker compose exec db pg_dump --data-only --table=service_connections <base>
```

Le résultat, avec le jeton factice lisible en clair, est ajouté ici avant la mise en place du chiffrement (SC-3), puis comparé au dump « après ».

## 3. SC-2 : conception

La décision et ses alternatives sont dans [ADR-006](../architecture/decisions/ADR-006-chiffrement-des-jetons.md). Résumé :

### 3.1 Algorithme

AES-256-GCM, du module `node:crypto` de Node.js (aucune dépendance ajoutée). Un nonce aléatoire de 96 bits par chiffrement. Les données associées (AAD) valent `<user_id>:<service_id>` : un jeton chiffré copié vers une autre ligne est refusé au déchiffrement.

### 3.2 Format stocké

Une seule chaîne par jeton, dans une colonne texte :

```text
v1:<identifiant de clé>:<nonce base64url>:<chiffré base64url>:<tag base64url>
```

`v1` permet de changer de format plus tard sans ambiguïté ; l'identifiant de clé permet la rotation (3.4).

### 3.3 Clé

- 32 octets aléatoires, générés par `openssl rand -base64 32`.
- Fournie au conteneur serveur par variable d'environnement : `TOKEN_ENCRYPTION_KEYS` (liste `identifiant:clé`) et `TOKEN_ENCRYPTION_ACTIVE_KEY` (identifiant utilisé pour chiffrer).
- Jamais dans le code, le dépôt, l'image Docker ni la base ; le fichier d'exemple des variables (`.env.example`) contient une valeur factice.
- Le serveur refuse de démarrer si la clé active est absente ou ne fait pas 32 octets.

### 3.4 Rotation

1. Ajouter une nouvelle clé à `TOKEN_ENCRYPTION_KEYS` et la déclarer active : les nouveaux jetons sont chiffrés avec elle, les anciens restent lisibles avec l'ancienne.
2. Lancer la commande de rechiffrement (SC-5) : chaque jeton chiffré avec une ancienne clé est déchiffré puis rechiffré avec la clé active.
3. Retirer l'ancienne clé une fois qu'aucune ligne ne la référence.

### 3.5 Altération

Le tag GCM est vérifié à chaque déchiffrement. En cas d'échec : aucune donnée n'est renvoyée, l'événement est journalisé **sans le jeton**, la connexion passe à « à reconnecter » ([SERVICE_SUBSCRIPTION_TASKS.md](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md) §3).

### 3.6 Point d'accès unique

Un seul service serveur chiffre et déchiffre, utilisé uniquement par l'accès à la table des connexions (SC-3, SEC-8 de [CODING_STANDARDS.md](../quality/CODING_STANDARDS.md)). Le reste du serveur ne voit jamais de jeton chiffré.

## 4. Note de preuve (format « Security Evidence ») — premiers éléments

| Rubrique | Contenu |
|---|---|
| Feature | SEC-CRYPTO |
| Affirmation | Un dump de la base ne révèle aucun jeton tiers utilisable, et un jeton modifié en base est refusé |
| Scénario d'attaque | L'attaquant obtient un dump de PostgreSQL (sauvegarde volée, accès en lecture à la base). Cible : les jetons OAuth et webhooks de `service_connections`. Impact sans protection : accès aux comptes Google, GitHub, Instagram et Discord des utilisateurs |
| Reproduction | `pg_dump` de la table des connexions sur la stack de démonstration, avec un jeton factice connu ; puis modification d'un octet d'un jeton chiffré et déclenchement d'un workflow qui l'utilise. Commandes exactes à ajouter avec SC-3 |
| Preuve observée | À relever : dump « avant » (jeton lisible), dump « après » (chaîne `v1:…` illisible), journal du refus après altération (sans jeton) |
| Protection | AES-256-GCM, clé hors base (section 3) ; implémentation : service de chiffrement du serveur (SC-3) |
| Vérification | À rejouer après SC-3 : même dump, même altération |
| Limites | Un attaquant qui obtient à la fois le dump **et** la variable d'environnement de la clé lit les jetons ; un serveur compromis en cours d'exécution voit les jetons déchiffrés ; les métadonnées (service connecté, dates, portées) restent lisibles |

## 5. Dépendances et questions

| Point | Avec qui |
|---|---|
| Le chiffrement se branche sur le stockage des connexions (C4, puis C8) : la forme de la colonne des jetons doit accepter la chaîne de la section 3.2 | Ana |
| Question 1 : les jetons de session et de confirmation seront-ils stockés sous forme de hash ? Ils ne relèvent pas de SEC-CRYPTO, mais l'inventaire doit dire comment ils sont protégés | Eric, Ana |
| Transmission des variables de la clé au conteneur serveur : dans le Docker Compose ([#114](https://github.com/eric-faure-dunand/AREA/issues/114)) et sur le serveur en ligne | Florent (Compose), Eric et Ana (serveur en ligne) |
| Les sauvegardes (SYS-BACKUP, critère c5) contiennent les jetons déjà chiffrés : rien à faire en plus si la clé n'est pas sauvegardée avec la base | Hilal |
