import { ServiceDeclaration } from "../connectorContract";

/** Longueur maximale d'une légende ou d'un commentaire Instagram. */
const TEXT_MAX_LENGTH = 2200;

const MEDIA_ID = {
  key: "media_id",
  type: "string",
  label: { fr: "Identifiant de la publication", en: "Post ID" },
} as const;
const PERMALINK = {
  key: "permalink",
  type: "string",
  label: { fr: "Lien de la publication", en: "Post link" },
} as const;

/**
 * Instagram : compte professionnel (Créateur ou Business) connecté par
 * Instagram Login. Les Actions surveillent le compte connecté.
 */
export const INSTAGRAM_SERVICE: ServiceDeclaration = {
  id: "instagram",
  name: { fr: "Instagram", en: "Instagram" },
  description: {
    fr: "Publications et commentaires d'un compte professionnel.",
    en: "Posts and comments of a professional account.",
  },
  actions: [
    {
      id: "instagram_post_published",
      name: { fr: "Nouvelle publication", en: "New post" },
      description: {
        fr: "Le compte connecté publie un contenu.",
        en: "The connected account publishes a post.",
      },
      params: [],
      publishes: [
        MEDIA_ID,
        {
          key: "caption",
          type: "string",
          label: { fr: "Légende", en: "Caption" },
        },
        {
          key: "media_url",
          type: "string",
          label: { fr: "Lien du média", en: "Media link" },
        },
        PERMALINK,
      ],
    },
    {
      id: "instagram_comment_received",
      name: { fr: "Nouveau commentaire", en: "New comment" },
      description: {
        fr: "Une publication du compte reçoit un commentaire.",
        en: "A post of the account receives a comment.",
      },
      params: [],
      publishes: [
        {
          key: "comment_id",
          type: "string",
          label: { fr: "Identifiant du commentaire", en: "Comment ID" },
        },
        {
          key: "comment_text",
          type: "string",
          label: { fr: "Commentaire", en: "Comment" },
        },
        MEDIA_ID,
        PERMALINK,
      ],
    },
  ],
  reactions: [
    {
      id: "instagram_publish_photo",
      name: { fr: "Publier une photo", en: "Publish a photo" },
      description: {
        fr: "Publie une image JPEG accessible par son lien, avec une légende.",
        en: "Publishes a JPEG image available at its link, with a caption.",
      },
      params: [
        {
          name: "image_url",
          type: "url",
          required: true,
          acceptsReferences: true,
          label: { fr: "Lien de l'image JPEG", en: "JPEG image link" },
        },
        {
          name: "caption",
          type: "text",
          required: false,
          acceptsReferences: true,
          label: { fr: "Légende", en: "Caption" },
          maxLength: TEXT_MAX_LENGTH,
        },
      ],
      // Publiées quand l'API les renvoie.
      publishes: [MEDIA_ID, PERMALINK],
    },
    {
      id: "instagram_reply_to_comment",
      name: { fr: "Répondre à un commentaire", en: "Reply to a comment" },
      description: {
        fr: "Répond au commentaire désigné par son identifiant.",
        en: "Replies to the comment with this ID.",
      },
      params: [
        {
          name: "comment_id",
          type: "string",
          required: true,
          acceptsReferences: true,
          label: { fr: "Identifiant du commentaire", en: "Comment ID" },
        },
        {
          name: "text",
          type: "text",
          required: true,
          acceptsReferences: true,
          label: { fr: "Réponse", en: "Reply" },
          maxLength: TEXT_MAX_LENGTH,
        },
      ],
      publishes: [],
    },
  ],
};
