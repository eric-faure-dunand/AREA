# ADR-003 : SMTP transactionnel pour la confirmation des comptes

- Statut : Acceptée pour U5, validation en ligne à réaliser
- Date / Sprint : 19/12/2026, milestone MVP
- Auteur(s) : Ana

## Besoin

Après une inscription locale, AREA doit envoyer un lien de confirmation
utilisable une seule fois pendant 24 heures. U5 prévoit aussi le renvoi du lien
et une boîte de test locale. Le MVP exige en plus un envoi depuis le serveur
en ligne. Le lien doit pointer vers l’origine HTTPS publique du client web.
[Tâches comptes et authentification](../../Backend/tasks/ACCOUNT_AUTH_TASKS.md)
· [Périmètre du MVP](../../management/MVP_SCOPE.md#q5-authentification-au-mvp)

## Alternatives considérées

Tarifs et limites publiés consultés le 19/12/2026. Ils sont à revérifier
avant l’activation du relais.

- **Brevo** : relais SMTP pour les emails transactionnels. L’offre gratuite
  annonce 300 envois par jour, sans report du solde. Ce plafond laisse une
  marge pour les inscriptions et renvois attendus lors du MVP, dont le volume
  reste une hypothèse. La clé SMTP et l’authentification DNS du domaine
  d’expédition sont nécessaires.
  [Offre gratuite](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan)
  · [Relais SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP)
  · [Authentification du domaine](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC)
- **Resend** : relais SMTP compatible avec Nodemailer et domaine vérifié.
  L’offre transactionnelle gratuite annonce 3 000 messages par mois,
  plafonnés à 100 par jour. C’est une option avec un coût initial comparable
  et un plafond quotidien inférieur, utile à distinguer si plusieurs
  démonstrations ont lieu le même jour.
  [Configuration SMTP](https://resend.com/docs/send-with-smtp)
  · [Tarifs](https://resend.com/pricing)
- **Amazon SES** : relais SMTP et tarification à l’usage, avec un prix de base
  publié de 0,10 USD pour 1 000 emails sortants au tarif à la carte, hors
  suppléments. Le bac à sable limite l’envoi à 200 messages par jour et exige
  des destinataires vérifiés, sauf simulateur. La demande d’accès production
  est régionale et représente une étape de mise en service supplémentaire.
  [Tarification](https://aws.amazon.com/ses/pricing/)
  · [Accès production](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)
- **Serveur SMTP autohébergé** : un MTA comme Postfix donne la maîtrise de
  l’infrastructure d’envoi. L’équipe doit l’exploiter et maintenir la
  configuration DNS, la réputation d’envoi, la surveillance et le traitement
  des rejets. L’absence de facturation par message ne couvre ni l’hébergement
  ni le temps d’exploitation.
  [Installation de Postfix](https://ubuntu.com/server/docs/how-to/mail-services/install-postfix/)
  · [Exigences d’envoi Gmail](https://support.google.com/mail/answer/81126)

Une API propriétaire peut offrir des modèles ou des événements de livraison
intégrés. U5 n’en dépend pas. Nodemailer fournit le transport SMTP utilisé
avec Mailpit et accepte les paramètres d’un relais externe, ce qui permet
de changer de fournisseur par configuration.
[Transport SMTP Nodemailer](https://nodemailer.com/smtp)
· [Mailpit](https://mailpit.axllent.org/docs/) (consultés le 19/12/2026).

## Preuves

La revue U5 sur `0aea1f8` a exercé le parcours avec le vrai client web,
le backend, PostgreSQL et Mailpit dans une stack Compose isolée. Les
comparaisons entre fournisseurs reposent sur leurs documentations.
Aucun benchmark ni essai d’envoi via Brevo n’a été réalisé.

## Décision

Utiliser **Mailpit** en développement et **Brevo** comme relais SMTP
transactionnel cible en production. Brevo combine une offre gratuite
adaptée au faible volume attendu, une marge journalière pour les renvois
et une intégration par le transport SMTP déjà en place.

Conserver **Nodemailer** derrière `MailService`. L’application construit le
message et son lien. Le choix du relais, les identifiants, l’expéditeur et
l’origine web sont fournis par les variables existantes. En production, le
transport exige une authentification, TLS avec certificat valide et une
origine web HTTPS. Le [README du serveur](../../../project/backend/README.md#brevo-en-production)
décrit le paramétrage cible.

Le lien utilise `/confirm#token=…`. Le navigateur traite le fragment
localement sans le transmettre lors de la navigation. Le client web récupère
le jeton, remplace l’adresse dans l’historique puis transmet le jeton dans
le corps du `POST /api/auth/confirm`
existant. La génération n’émet plus de jeton en paramètre de requête.
[RFC 3986, section 3.5](https://datatracker.ietf.org/doc/html/rfc3986#section-3.5)

## Compromis et conséquences

L’envoi en ligne dépend du relais, de ses quotas et de sa disponibilité.
L’acceptation SMTP ne garantit pas la réception en boîte. Un volume supérieur
aux prévisions pourra nécessiter une offre différente. L’équipe devra
authentifier le domaine expéditeur et vérifier la délivrabilité et les
rebonds. Brevo traite l’adresse du destinataire et le contenu du message,
y compris le lien de confirmation. Les conditions de traitement, les accès
aux journaux du fournisseur et la conservation des données restent à vérifier.

La file de renvoi en mémoire peut perdre les demandes en attente au
redémarrage. Un échec après renouvellement laisse l’ancien lien invalide
et une nouvelle demande est possible après le délai prévu.

## Résultat observé

Mailpit a reçu les messages fictifs d’inscription et de renvoi. Dans le
navigateur, le lien reçu a confirmé le compte, le rejeu et l’expiration ont été
refusés, et le renvoi a invalidé l’ancien lien avant la confirmation avec le
nouveau. Le journal d’accès nginx a exclu les paramètres de l’URL. Un
`500` provoqué sur `/confirm` a toutefois reproduit la présence du jeton fictif
dans le journal d’erreurs nginx avec l’ancien format. Avec le fragment, le
test Docker conserve le diagnostic du `500` et le marqueur est absent des
deux journaux. **SEC-2** reste à vérifier en ligne, notamment pour la capture
des corps HTTP et les éventuelles réécritures du lien par Brevo.

Le [contrôle de déploiement](../../management/DEPLOY_CHECK.md#validation-en-ligne-de-u5-à-faire)
recense la validation réelle de Brevo, du proxy HTTPS et des journaux sur
le serveur. La traduction du message reste suivie par
[L11](../../Frontend/tasks/ACCESSIBILITY_I18N_TASKS.md). Les écarts web
constatés sont à transmettre à Florent. Le formulaire annonce 8 caractères
alors que l’API en exige 12, et le texte du renvoi annonce un envoi alors
que `202` signifie une acceptation en file.
