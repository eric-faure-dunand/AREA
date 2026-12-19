// Règles ESLint de l'équipe, communes aux trois projets
// (doc/quality/CODING_STANDARDS.md, section 7).
// Utilisé par : project/backend/eslint.config.mjs.

/** NOM-1 : fichiers en camelCase. */
export const fileNamingRules = {
  "unicorn/filename-case": ["error", { case: "camelCase" }],
};

/** NOM-2 à NOM-6 : nommage du code. */
export const codeNamingRules = {
  "@typescript-eslint/naming-convention": [
    "error",
    { selector: "default", format: ["camelCase"] },
    // Constantes globales (NOM-4) et composants React (PascalCase).
    {
      selector: "variable",
      format: ["camelCase", "PascalCase", "UPPER_CASE"],
    },
    // Composants React et décorateurs (`@IsStringRecord()`) en PascalCase.
    { selector: "function", format: ["camelCase", "PascalCase"] },
    { selector: "typeLike", format: ["PascalCase"] },
    // NOM-3 : pas de préfixe I sur les interfaces.
    {
      selector: "interface",
      format: ["PascalCase"],
      custom: { regex: "^I[A-Z]", match: false },
    },
    // NOM-5 : booléens préfixés.
    {
      selector: ["variable", "parameter"],
      types: ["boolean"],
      format: ["PascalCase"],
      prefix: ["is", "has", "can", "should"],
    },
    { selector: "enumMember", format: ["PascalCase", "UPPER_CASE"] },
    // Les clés d'objets (en-têtes HTTP, colonnes SQL) et les imports suivent leur source.
    { selector: ["objectLiteralProperty", "import"], format: null },
  ],
};

/** CC-2 : seuils indicatifs, en avertissement : le relecteur décide. */
export const sizeRules = {
  "max-lines-per-function": [
    "warn",
    { max: 40, skipBlankLines: true, skipComments: true },
  ],
  complexity: ["warn", 10],
  "max-lines": ["warn", { max: 300, skipBlankLines: true, skipComments: true }],
  "max-params": ["warn", 4],
};

/** CC-4, CC-6, CC-9 : pas de `any`, de code inutile ni d'erreur ignorée. */
export const cleanCodeRules = {
  // CC-4 : any et désactivations de TypeScript seulement avec une justification.
  "@typescript-eslint/no-explicit-any": "error",
  "@typescript-eslint/ban-ts-comment": [
    "error",
    {
      "ts-expect-error": "allow-with-description",
      "ts-ignore": "allow-with-description",
      "ts-nocheck": true,
      minimumDescriptionLength: 10,
    },
  ],
  "@eslint-community/eslint-comments/require-description": "error",
  // CC-6 : pas de console ni de variable inutilisée.
  "no-console": "error",
  "@typescript-eslint/no-unused-vars": "error",
  // CC-9 : aucune erreur ignorée.
  "no-empty": "error",
  "@typescript-eslint/no-floating-promises": "error",
};

/** SEC-5 : aucune évaluation de code. */
export const securityRules = {
  "no-eval": "error",
  "no-implied-eval": "error",
  "no-new-func": "error",
};

export const teamRules = {
  ...fileNamingRules,
  ...codeNamingRules,
  ...sizeRules,
  ...cleanCodeRules,
  ...securityRules,
};
