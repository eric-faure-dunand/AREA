# Catalogue des Actions et REActions

Ce catalogue précise les composants des six services retenus dans [SERVICES_SELECTION.md](./SERVICES_SELECTION.md). Les exemples sont choisis pour répondre à un besoin concret et s'assembler en workflows utiles.

## Règles de comptage et de fonctionnement

- Une **Action** détecte un événement dans un service et publie ses données dans le contexte du workflow.
- Une **REAction** exécute une tâche dans un service. Ses résultats peuvent, lorsqu'ils existent, être réutilisés par les étapes suivantes.
- Chaque service propose au moins **deux composants**. Un composant peut être une Action ou une REAction : Open-Meteo et NASA étant en lecture seule, leurs composants sont des Actions.
- Le catalogue compte **21 composants** : 14 Actions et 7 REActions. Les six services et leurs composants sont destinés aux deux clients ; le seuil devra être vérifié sur le client le moins complet une fois les connecteurs implémentés.
- Les clés indiquées sont celles que les workflows peuvent référencer. Les paramètres, leurs types et les clés publiées sont déclarés par le serveur, dans le dossier de chaque service ([src/connectors](../../project/backend/src/connectors), [#224](https://github.com/eric-faure-dunand/AREA/issues/224)) ; ce catalogue en reste le résumé.

## GitHub — 6 composants

L'accès se fait via OAuth2. Chaque Action surveille un dépôt ; chaque REAction désigne son dépôt cible. Pour plusieurs dépôts, l'utilisateur crée plusieurs workflows.

| Identifiant | Type | Paramètres et données publiées | Usage concret |
|---|---|---|---|
| `github_issue_opened` | Action | Dépôt surveillé (`propriétaire/nom`) ; publie `issue_number`, `issue_title`, `issue_url`, `author` et `repository`. | Lorsqu'une issue est créée sur le dépôt AREA, envoyer un message dans le salon d'équipe. |
| `github_issue_assigned_to_me` | Action | Dépôt surveillé (`propriétaire/nom`) ; ne déclenche que si l'issue est assignée à l'utilisateur ; publie `issue_number`, `issue_title`, `issue_url` et `repository`. | Ajouter une issue qui m'est assignée à mon agenda pour ne pas oublier de la traiter. |
| `github_review_requested` | Action | Dépôt surveillé (`propriétaire/nom`) ; publie `pr_number`, `pr_title`, `pr_url`, `author` et `base_branch`. | Avertir le reviewer et distinguer une demande de review vers `prod` d'une autre demande. |
| `github_pull_request_merged` | Action | Dépôt surveillé et branche cible facultative ; publie `pr_number`, `pr_title`, `pr_url`, `base_branch` et `author`. | Annoncer dans Discord la fusion d'une PR importante. |
| `github_create_issue` | REAction | Dépôt cible, titre et corps ; publie `issue_number` et `issue_url`. | Créer automatiquement une issue de suivi à partir d'un événement reçu dans un autre service. |
| `github_comment_on_issue_or_pr` | REAction | Issue ou PR cible et texte du commentaire. | Ajouter sur la PR un commentaire contenant le lien d'un événement d'agenda créé dans le même workflow. |

## Discord — 3 composants

L'envoi se fait dans le salon choisi par l'utilisateur via un webhook autorisé en OAuth2. La détection des messages nécessite en plus un bot et les permissions correspondantes ; elle est soumise à cette contrainte technique.

| Identifiant | Type | Paramètres et données publiées | Usage concret |
|---|---|---|---|
| `discord_message_posted` | Action | Salon surveillé ; publie `message_id`, `channel_id`, `author`, `content` et `created_at`. | Réagir automatiquement à une consigne publiée dans un salon de coordination. |
| `discord_message_mentions_me` | Action | Salon surveillé ; ne déclenche que si l'utilisateur est mentionné ; publie les mêmes clés que `discord_message_posted`. | Recevoir ailleurs une alerte lorsqu'un coéquipier me mentionne. |
| `discord_send_message` | REAction | Salon autorisé et texte ; accepte aussi une URL d'image pour les messages qui en contiennent une. | Recevoir dans le salon d'équipe une alerte quand une review GitHub est demandée. |

## Google — 4 composants

Gmail et Google Calendar forment un seul service et utilisent le même compte OAuth2, conformément à la sélection des services.

| Identifiant | Type | Paramètres et données publiées | Usage concret |
|---|---|---|---|
| `google_gmail_message_received` | Action | Filtre facultatif sur l'expéditeur ou l'objet ; publie `message_id`, `sender`, `subject`, `snippet` et `received_at`. | Signaler dans Discord un nouveau mail de l'école qui correspond à un filtre important. |
| `google_calendar_event_approaching` | Action | Agenda et délai avant l'événement ; publie `event_id`, `title`, `starts_at` et `event_url`. | Envoyer un rappel Discord avant une échéance inscrite dans l'agenda. |
| `google_gmail_send_message` | REAction | Destinataire, objet et corps du mail. | Envoyer au reviewer un résumé et les liens utiles après une demande de review urgente. |
| `google_calendar_create_event` | REAction | Agenda, titre, début et durée ; publie `event_url`. | Réserver un créneau pour traiter une review GitHub et réutiliser le lien de l'événement dans un commentaire. |

## Instagram — 4 composants

L'API retenue nécessite un compte professionnel (Créateur ou Business) autorisé comme testeur de l'application. La publication d'une photo exige une image JPEG accessible par URL.

| Identifiant | Type | Paramètres et données publiées | Usage concret |
|---|---|---|---|
| `instagram_post_published` | Action | Compte surveillé ; publie `media_id`, `caption`, `media_url` et `permalink`. | Partager dans Discord le lien d'une nouvelle publication du compte. |
| `instagram_comment_received` | Action | Publications du compte ; publie `comment_id`, `comment_text`, `media_id` et `permalink`. | Signaler dans Discord un commentaire pour pouvoir y répondre rapidement. |
| `instagram_publish_photo` | REAction | URL d'une image JPEG publique et légende ; publie l'identifiant et le lien de la publication lorsqu'ils sont fournis par l'API. | Publier sur le compte la photo APOD du jour avec son titre en légende. |
| `instagram_reply_to_comment` | REAction | Identifiant du commentaire et texte de réponse. | Répondre automatiquement à un commentaire selon le contexte du workflow. |

## Météo — Open-Meteo — 2 composants

Le service est consulté sans compte utilisateur ni clé d'API. Ces Actions sont en lecture seule : aucune REAction n'est prévue dans Open-Meteo.

| Identifiant | Type | Paramètres et données publiées | Usage concret |
|---|---|---|---|
| `weather_rain_forecast` | Action | Latitude et longitude, période (heures à venir) et seuil de probabilité ; publie `forecast_time`, `precipitation_probability` et `location`. | Si une forte probabilité de pluie est prévue demain matin, prévenir l'utilisateur dans Discord. |
| `weather_temperature_below_threshold` | Action | Latitude et longitude, période (heures à venir) et seuil en degrés Celsius ; publie `forecast_time`, `temperature` et `location`. | Avertir l'utilisateur lorsqu'une température basse est prévue avant son trajet. |

## NASA — Astronomy Picture of the Day — 2 composants

La clé d'API NASA est configurée côté serveur et n'est pas un compte utilisateur. Les Actions exposent le type de média afin qu'un workflow puisse traiter une vidéo sans la présenter comme une image.

| Identifiant | Type | Paramètres et données publiées | Usage concret |
|---|---|---|---|
| `nasa_apod_published` | Action | Déclenchement sur le nouvel APOD ; publie `title`, `media_type`, `url`, `explanation` et `date`. | Envoyer chaque jour le contenu NASA sur Discord ; une condition peut séparer image et vidéo. |
| `nasa_apod_image_published` | Action | Déclenchement uniquement si le nouvel APOD est une image ; publie `title`, `media_type`, `url`, `explanation` et `date`. | Alimenter directement la publication Instagram sans tenter d'envoyer une vidéo comme image. |

## Vérification du seuil

| Service | Actions | REActions | Total |
|---|---:|---:|---:|
| GitHub | 4 | 2 | 6 |
| Discord | 2 | 1 | 3 |
| Google | 2 | 2 | 4 |
| Instagram | 2 | 2 | 4 |
| Météo — Open-Meteo | 2 | 0 | 2 |
| NASA — APOD | 2 | 0 | 2 |
| **Total** | **14** | **7** | **21** |

Le total dépasse le minimum `A + R ≥ 12`, et chaque service propose au moins deux composants. Les deux Actions Discord restent conditionnées à la faisabilité du bot ; le seuil final ne devra pas les compter si elles ne sont pas réellement accessibles sur le client le moins complet. La définition des workflows qui combinent ces composants est suivie dans l'issue #5.
