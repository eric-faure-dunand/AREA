import { ParamDeclaration, ServiceDeclaration } from "../connectorContract";

/** Délai maximal avant un événement : une semaine, en minutes. */
const WEEK_MINUTES = 7 * 24 * 60;
/** Durée maximale d'un événement créé : une journée, en minutes. */
const DAY_MINUTES = 24 * 60;

const CALENDAR: ParamDeclaration = {
  name: "calendar_id",
  type: "string",
  required: false,
  acceptsReferences: false,
  label: {
    fr: "Agenda (principal par défaut)",
    en: "Calendar (primary by default)",
  },
  default: "primary",
};

/**
 * Google : Gmail et Agenda partagent une seule connexion OAuth2, avec accès
 * hors ligne. Les dates sont publiées au format ISO 8601.
 */
export const GOOGLE_SERVICE: ServiceDeclaration = {
  id: "google",
  name: { fr: "Google (Gmail et Agenda)", en: "Google (Gmail and Calendar)" },
  description: {
    fr: "Mails et agenda du compte Google connecté.",
    en: "Mail and calendar of the connected Google account.",
  },
  actions: [
    {
      id: "google_gmail_message_received",
      name: { fr: "Nouveau mail", en: "New email" },
      description: {
        fr: "Un mail arrive, filtré sur l'expéditeur ou l'objet si vous le précisez.",
        en: "An email arrives, filtered by sender or subject if you set them.",
      },
      params: [
        {
          name: "sender",
          type: "string",
          required: false,
          acceptsReferences: false,
          label: { fr: "Expéditeur contient", en: "Sender contains" },
          maxLength: 320,
        },
        {
          name: "subject",
          type: "string",
          required: false,
          acceptsReferences: false,
          label: { fr: "Objet contient", en: "Subject contains" },
          maxLength: 255,
        },
      ],
      publishes: [
        {
          key: "message_id",
          type: "string",
          label: { fr: "Identifiant du mail", en: "Email ID" },
        },
        {
          key: "sender",
          type: "string",
          label: { fr: "Expéditeur", en: "Sender" },
        },
        {
          key: "subject",
          type: "string",
          label: { fr: "Objet", en: "Subject" },
        },
        {
          key: "snippet",
          type: "string",
          label: { fr: "Extrait", en: "Snippet" },
        },
        {
          key: "received_at",
          type: "string",
          label: { fr: "Reçu le", en: "Received at" },
        },
      ],
    },
    {
      id: "google_calendar_event_approaching",
      name: { fr: "Événement qui approche", en: "Upcoming event" },
      description: {
        fr: "Un événement de l'agenda commence dans le délai choisi.",
        en: "A calendar event starts within the chosen delay.",
      },
      params: [
        CALENDAR,
        {
          name: "minutes_before",
          type: "number",
          required: true,
          acceptsReferences: false,
          label: { fr: "Minutes avant le début", en: "Minutes before start" },
          default: "30",
          min: 1,
          max: WEEK_MINUTES,
        },
      ],
      publishes: [
        {
          key: "event_id",
          type: "string",
          label: { fr: "Identifiant de l'événement", en: "Event ID" },
        },
        { key: "title", type: "string", label: { fr: "Titre", en: "Title" } },
        {
          key: "starts_at",
          type: "string",
          label: { fr: "Début", en: "Starts at" },
        },
        {
          key: "event_url",
          type: "string",
          label: { fr: "Lien de l'événement", en: "Event link" },
        },
      ],
    },
  ],
  reactions: [
    {
      id: "google_gmail_send_message",
      name: { fr: "Envoyer un mail", en: "Send an email" },
      description: {
        fr: "Envoie un mail depuis le compte connecté.",
        en: "Sends an email from the connected account.",
      },
      params: [
        {
          name: "to",
          type: "email",
          required: false,
          acceptsReferences: true,
          label: {
            fr: "Destinataire (vous-même par défaut)",
            en: "Recipient (yourself by default)",
          },
          maxLength: 320,
        },
        {
          name: "subject",
          type: "string",
          required: true,
          acceptsReferences: true,
          label: { fr: "Objet", en: "Subject" },
          maxLength: 255,
        },
        {
          name: "body",
          type: "text",
          required: true,
          acceptsReferences: true,
          label: { fr: "Message", en: "Message" },
        },
      ],
      publishes: [],
    },
    {
      id: "google_calendar_create_event",
      name: { fr: "Créer un événement", en: "Create an event" },
      description: {
        fr: "Ajoute un événement à l'agenda, qui commence après le délai choisi.",
        en: "Adds an event to the calendar, starting after the chosen delay.",
      },
      params: [
        CALENDAR,
        {
          name: "title",
          type: "string",
          required: true,
          acceptsReferences: true,
          label: { fr: "Titre", en: "Title" },
        },
        {
          name: "starts_in_minutes",
          type: "number",
          required: false,
          acceptsReferences: true,
          label: { fr: "Début dans (minutes)", en: "Starts in (minutes)" },
          default: "60",
          min: 0,
          max: WEEK_MINUTES,
        },
        {
          name: "duration_minutes",
          type: "number",
          required: true,
          acceptsReferences: true,
          label: { fr: "Durée (minutes)", en: "Duration (minutes)" },
          default: "30",
          min: 1,
          max: DAY_MINUTES,
        },
      ],
      publishes: [
        {
          key: "event_url",
          type: "string",
          label: { fr: "Lien de l'événement", en: "Event link" },
        },
      ],
    },
  ],
};
