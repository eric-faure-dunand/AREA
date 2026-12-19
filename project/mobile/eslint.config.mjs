// Configuration ESLint du client mobile.
// Chaque règle renvoie à son identifiant dans doc/quality/CODING_STANDARDS.md (section 7).
import js from "@eslint/js";
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import prettier from "eslint-config-prettier";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import unicorn from "eslint-plugin-unicorn";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "node_modules/",
      ".expo/",
      "android/",
      "ios/",
      "dist/",
      "coverage/",
      // Types générés depuis l'OpenAPI du serveur : jamais modifiés à la main
      // (ARCH-31), donc ni lintés ni formatés.
      "src/api/schema.d.ts",
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  react.configs.flat.recommended,
  react.configs.flat["jsx-runtime"],
  reactHooks.configs.flat["recommended-latest"],
  comments.recommended,
  {
    languageOptions: {
      parserOptions: {
        // Les règles qui ont besoin des types (CC-9, NOM-5) lisent tsconfig.json.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: { react: { version: "detect" } },
    plugins: { unicorn },
    rules: {
      // NOM-1 : fichiers en camelCase.
      "unicorn/filename-case": ["error", { case: "camelCase" }],

      // NOM-2 à NOM-6 : nommage du code.
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: ["camelCase"] },
        // Composants React (PascalCase) et constantes globales (NOM-4).
        {
          selector: "variable",
          format: ["camelCase", "PascalCase", "UPPER_CASE"],
        },
        { selector: "function", format: ["camelCase", "PascalCase"] },
        {
          selector: "typeLike",
          format: ["PascalCase"],
        },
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
        // Les clés d'objets (styles, en-têtes HTTP) et les imports suivent leur source.
        { selector: ["objectLiteralProperty", "import"], format: null },
      ],

      // CC-2 : seuils indicatifs, en avertissement.
      "max-lines-per-function": [
        "warn",
        { max: 40, skipBlankLines: true, skipComments: true },
      ],
      complexity: ["warn", 10],
      "max-lines": [
        "warn",
        { max: 300, skipBlankLines: true, skipComments: true },
      ],
      "max-params": ["warn", 4],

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

      // SEC-5 : aucune évaluation de code.
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",

      // SEC-6 : aucun HTML injecté.
      "react/no-danger": "error",
    },
  },
  {
    // Les fichiers de configuration en JavaScript ne passent pas par TypeScript.
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  // Désactive les règles de style qui entreraient en conflit avec Prettier (FMT-2).
  prettier,
);
