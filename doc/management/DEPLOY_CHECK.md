# Vérification « clone neuf »

Principe : sur un clone neuf du dépôt, suivre **uniquement** le [README](../../README.md) (section « Lancer le produit ») et lancer le produit. Chaque écart trouvé est corrigé dans le README ou dans la stack, puis noté ici.

## Essai 1 : 15/12/2026

| Élément | Valeur |
|---|---|
| Version testée | Branche `dev` (commit `7615452`, avec la section « Lancer le produit » du README) |
| Environnement | Conteneur Linux 6.18, 4 processeurs, 15 Go de mémoire ; Docker 29.9.3, Docker Compose 5.7.1 |
| Point de départ | Clone neuf dans un dossier vide ; images et cache de build Docker du projet supprimés avant l'essai |
| Particularité | Environnement de développement dont le réseau sortant passe par un proxy filtrant (voir « Limites ») |

### Étapes suivies

| Étape du README | Résultat |
|---|---|
| `docker compose up --build` depuis la racine | **Échec** sur le service `client_mobile` : `apt-get` ne peut pas joindre `deb.debian.org` (bloqué par le réseau de l'environnement de test). Le serveur et le client web se construisent sans erreur |
| Serveur : http://localhost:8080/health | `200 {"status":"ok"}` |
| Client web : http://localhost:8081 | `200`, page « AREA » ; `/api/` et `/about.json` sont relayés au serveur |
| APK : http://localhost:8081/client.apk | `404` : APK non construit dans cet essai |
| `docker compose down` | Arrête et supprime les conteneurs |

Le serveur et le client web ont été démarrés avec `docker compose up -d server` puis `docker compose up -d --no-deps client_web`, car le client web attend normalement la fin du build Android.

### Écarts trouvés et corrections

| Écart | Correction |
|---|---|
| Le README ne disait pas qu'un accès à Internet et les ports 8080 et 8081 libres sont nécessaires | Ajouté aux prérequis du README |
| Le README ne disait pas que le client web attend la construction de l'APK : si le build Android échoue, le client web ne démarre pas | Ajouté au README, sous le tableau des adresses |

### Limites de cet essai

- **APK non vérifié.** Le réseau de l'environnement de test refuse `deb.debian.org`, nécessaire au Dockerfile mobile pour installer Java : la construction de l'APK, son dépôt dans le volume `area_apk` et son téléchargement depuis le client web **n'ont pas été vérifiés**.
- Dans cet environnement, les images de base Node ont reçu localement le certificat du proxy pour que les téléchargements fonctionnent. Ce réglage est propre à l'environnement de test et ne fait pas partie du dépôt.

## Essai 2 : à faire par l'équipe

À refaire par un membre de l'équipe qui n'a pas écrit le README, sur sa propre machine, avant de fermer #116 :

| Étape | Résultat attendu | Résultat observé |
|---|---|---|
| Clone neuf, puis `docker compose up --build` | Les trois services se construisent ; `client_mobile` s'arrête avec le code 0 | _à compléter_ |
| http://localhost:8080/health | `200` | _à compléter_ |
| http://localhost:8081 | Page du client web | _à compléter_ |
| http://localhost:8081/client.apk | Téléchargement de l'APK | _à compléter_ |
| Installation de l'APK sur un téléphone ou un émulateur Android | L'application s'ouvre | _à compléter_ |
| `docker compose down` | Stack arrêtée | _à compléter_ |

À noter aussi : date, membre, système, versions de Docker et de Compose, durée du premier lancement, et tout écart avec le README (corrigé dans la même PR).

## Validation en ligne de U5 à faire

La [cible MVP](../architecture/ARCHITECTURE.md#7-déploiement-cible-du-mvp)
associe un VPS Linux, la stack Compose et un proxy HTTPS avec Let’s Encrypt.
L’[ADR-003](../architecture/decisions/ADR-003-smtp-transactionnel.md) retient
Brevo. La revue locale avec Mailpit est acquise. Les contrôles ci-dessous
restent à exécuter sur l’environnement déployé.

- [ ] Choisir l’hébergeur, le domaine, le proxy et le client ACME avec
  l’équipe. Configurer le DNS, vérifier l’émission et le renouvellement du
  certificat ainsi que l’accès HTTPS depuis un navigateur externe.
- [ ] Vérifier que le proxy relaie le web et l’API, que PostgreSQL et les
  ports applicatifs directs restent privés et que le profil Mailpit est
  désactivé sur le serveur en ligne. Restreindre les ports hôte 8080 et
  8081 publiés par la stack standard dans la configuration de déploiement.
- [ ] Vérifier **SEC-2** avec un marqueur fictif dans les journaux
  d’accès et d’erreurs de nginx et du proxy HTTPS externe, y compris les
  redirections et réponses d’erreur. Le journal d’erreurs nginx a déjà
  exposé le marqueur sur un `500` local de `/confirm`. Traiter cet écart
  avant d’utiliser un lien réel.
- [ ] Authentifier le domaine expéditeur selon les instructions Brevo,
  configurer l’adresse d’envoi et injecter les identifiants SMTP hors du
  dépôt. Vérifier depuis le conteneur le DNS, l’egress SMTP, TLS et
  l’authentification avec les
  [variables existantes](../../project/backend/README.md#brevo-en-production).
- [ ] Sur une boîte de test autorisée, vérifier la réception via Brevo,
  le classement du message, le lien HTTPS, la confirmation, le refus du
  rejeu et le renvoi. Consigner le résultat sans copier le jeton ni le message.
- [ ] Suivre la traduction des emails dans
  [L11](../Frontend/tasks/ACCESSIBILITY_I18N_TASKS.md) et transmettre à
  Florent les deux écarts web répertoriés dans l’ADR-003.
