import { ParamDeclaration, ServiceDeclaration } from "../connectorContract";

/** Prévisions horaires d'Open-Meteo : jusqu'à 16 jours, en heures. */
const FORECAST_MAX_HOURS = 16 * 24;

const LOCATION: readonly ParamDeclaration[] = [
  {
    name: "latitude",
    type: "number",
    required: true,
    acceptsReferences: false,
    label: { fr: "Latitude", en: "Latitude" },
    min: -90,
    max: 90,
  },
  {
    name: "longitude",
    type: "number",
    required: true,
    acceptsReferences: false,
    label: { fr: "Longitude", en: "Longitude" },
    min: -180,
    max: 180,
  },
  {
    name: "hours_ahead",
    type: "number",
    required: true,
    acceptsReferences: false,
    label: { fr: "Dans les prochaines heures", en: "Within the next hours" },
    default: "24",
    min: 1,
    max: FORECAST_MAX_HOURS,
  },
];

const FORECAST_TIME = {
  key: "forecast_time",
  type: "string",
  label: { fr: "Heure de la prévision", en: "Forecast time" },
} as const;
const LOCATION_KEY = {
  key: "location",
  type: "string",
  label: {
    fr: "Lieu (latitude, longitude)",
    en: "Location (latitude, longitude)",
  },
} as const;

/** Open-Meteo : prévisions sans compte ni clé, en lecture seule. */
export const WEATHER_SERVICE: ServiceDeclaration = {
  id: "weather",
  name: { fr: "Météo (Open-Meteo)", en: "Weather (Open-Meteo)" },
  description: {
    fr: "Prévisions météo d'un lieu, sans compte.",
    en: "Weather forecasts for a location, without an account.",
  },
  actions: [
    {
      id: "weather_rain_forecast",
      name: { fr: "Pluie prévue", en: "Rain forecast" },
      description: {
        fr: "La probabilité de pluie dépasse le seuil dans la période choisie.",
        en: "The chance of rain exceeds the threshold within the chosen period.",
      },
      params: [
        ...LOCATION,
        {
          name: "probability_threshold",
          type: "number",
          required: true,
          acceptsReferences: false,
          label: {
            fr: "Seuil de probabilité (%)",
            en: "Probability threshold (%)",
          },
          default: "50",
          min: 0,
          max: 100,
        },
      ],
      publishes: [
        FORECAST_TIME,
        {
          key: "precipitation_probability",
          type: "number",
          label: { fr: "Probabilité de pluie (%)", en: "Chance of rain (%)" },
        },
        LOCATION_KEY,
      ],
    },
    {
      id: "weather_temperature_below_threshold",
      name: { fr: "Température basse", en: "Low temperature" },
      description: {
        fr: "La température passe sous le seuil dans la période choisie.",
        en: "The temperature drops below the threshold within the chosen period.",
      },
      params: [
        ...LOCATION,
        {
          name: "threshold_celsius",
          type: "number",
          required: true,
          acceptsReferences: false,
          label: { fr: "Seuil (°C)", en: "Threshold (°C)" },
          default: "0",
          min: -100,
          max: 60,
        },
      ],
      publishes: [
        FORECAST_TIME,
        {
          key: "temperature",
          type: "number",
          label: { fr: "Température (°C)", en: "Temperature (°C)" },
        },
        LOCATION_KEY,
      ],
    },
  ],
  reactions: [],
};
