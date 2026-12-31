import { ServiceDeclaration } from "../connectorContract";

/** Longueur maximale du contenu d'un message Discord. */
const DISCORD_MESSAGE_MAX_LENGTH = 2000;

/**
 * Discord : le message part dans le salon choisi à la connexion du service
 * (C9). La clé publiée `message_url` attend la confirmation de DF2.
 */
export const DISCORD_SERVICE: ServiceDeclaration = {
  id: "discord",
  name: { fr: "Discord", en: "Discord" },
  description: {
    fr: "Messagerie d'équipe : envoi de messages dans un salon.",
    en: "Team messaging: sends messages to a channel.",
  },
  actions: [],
  reactions: [
    {
      id: "discord_send_message",
      name: { fr: "Envoyer un message", en: "Send a message" },
      description: {
        fr: "Envoie un message dans le salon choisi en connectant Discord.",
        en: "Sends a message to the channel chosen when connecting Discord.",
      },
      params: [
        {
          name: "text",
          type: "text",
          required: true,
          acceptsReferences: true,
          label: { fr: "Message", en: "Message" },
          maxLength: DISCORD_MESSAGE_MAX_LENGTH,
        },
        {
          name: "image_url",
          type: "url",
          required: false,
          acceptsReferences: true,
          label: { fr: "Lien de l'image", en: "Image link" },
        },
      ],
      publishes: [],
    },
  ],
};
