import { ValidateBy, ValidationOptions, buildMessage } from "class-validator";

/**
 * Vrai si la valeur est un objet simple (ni tableau, ni instance de classe)
 * dont toutes les valeurs sont du texte : la forme des paramètres d'un nœud.
 */
export function isStringRecord(
  value: unknown,
): value is Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    return false;
  }
  return Object.values(value).every((entry) => typeof entry === "string");
}

/** Décorateur class-validator : la propriété doit vérifier isStringRecord. */
export function IsStringRecord(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: "isStringRecord",
      validator: {
        validate: (value: unknown): boolean => isStringRecord(value),
        defaultMessage: buildMessage(
          (eachPrefix) =>
            `${eachPrefix}$property must be an object whose values are strings`,
          validationOptions,
        ),
      },
    },
    validationOptions,
  );
}
