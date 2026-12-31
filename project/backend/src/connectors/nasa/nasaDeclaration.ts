import { ServiceDeclaration } from "../connectorContract";

/**
 * NASA, APOD : lecture avec la clé d'API du serveur, sans compte utilisateur.
 * Clés publiées : ACTIONS_REACTIONS.md, confirmées avec l'API en DF2.
 */
export const NASA_SERVICE: ServiceDeclaration = {
  id: "nasa",
  name: { fr: "NASA", en: "NASA" },
  description: {
    fr: "La photo astronomique du jour (APOD) publiée par la NASA.",
    en: "The Astronomy Picture of the Day (APOD) published by NASA.",
  },
  actions: [
    {
      id: "nasa_apod_published",
      name: { fr: "Nouvelle photo du jour", en: "New picture of the day" },
      description: {
        fr: "Se déclenche quand la NASA publie l'APOD du jour, image ou vidéo.",
        en: "Triggers when NASA publishes the APOD of the day, image or video.",
      },
      params: [],
      publishes: [
        { key: "title", type: "string", label: { fr: "Titre", en: "Title" } },
        {
          key: "media_type",
          type: "string",
          label: { fr: "Type de média", en: "Media type" },
        },
        {
          key: "url",
          type: "string",
          label: { fr: "Lien du média", en: "Media link" },
        },
        {
          key: "explanation",
          type: "string",
          label: { fr: "Explication", en: "Explanation" },
        },
        { key: "date", type: "string", label: { fr: "Date", en: "Date" } },
      ],
    },
  ],
  reactions: [],
};
