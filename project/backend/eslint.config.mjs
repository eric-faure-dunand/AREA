// Configuration ESLint du serveur.
// Les règles de l'équipe viennent de ../eslintTeamRules.mjs
// (doc/quality/CODING_STANDARDS.md, section 7) ; ce fichier ajoute les réglages propres à NestJS et aux tests node:test.
import js from "@eslint/js";
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import prettier from "eslint-config-prettier";
import unicorn from "eslint-plugin-unicorn";
import tseslint from "typescript-eslint";
import { teamRules } from "../eslintTeamRules.mjs";

export default tseslint.config(
  { ignores: ["dist/"] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  comments.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { unicorn },
    rules: {
      ...teamRules,
      "@typescript-eslint/no-extraneous-class": [
        "error",
        { allowWithDecorator: true },
      ],
    },
  },
  {
    files: ["test/**/*.ts"],
    rules: {
      // Un `describe` regroupe tous les cas d'un fichier : les seuils de taille de CC-2 ne s'appliquent pas aux tests.
      "max-lines-per-function": "off",
      "max-lines": "off",
      // `import x = require()` donne l'objet exports réel d'un module, que mock.method peut remplacer (argon2 dans password.service.spec.ts).
      "@typescript-eslint/no-require-imports": [
        "error",
        { allowAsImport: true },
      ],
      // node:test attend lui-même les promesses de describe, it et des hooks.
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            {
              from: "package",
              package: "node:test",
              name: [
                "describe",
                "it",
                "test",
                "before",
                "after",
                "beforeEach",
                "afterEach",
              ],
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  prettier,
);
