import css from "@eslint/css";
import js from "@eslint/js";
import json from "@eslint/json";
import markdown from "@eslint/markdown";
import stylistic from "@stylistic/eslint-plugin";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import astro from "eslint-plugin-astro";
import * as mdx from "eslint-plugin-mdx";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";
import { tailwind4 } from "tailwind-csstree";
import ts from "typescript-eslint";

export default defineConfig(
  globalIgnores([".astro/", ".pnpm-store/", ".vercel/", "dist/"]),
  { plugins: { "@stylistic": stylistic } },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx,astro}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [ts.configs.strict],
  },
  {
    files: ["**/*.tsx"],
    extends: [hooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  astro.configs.recommended,
  {
    files: ["**/*.astro"],
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
  {
    files: ["**/*.css"],
    language: "css/css",
    plugins: { css },
    extends: [css.configs.recommended],
    languageOptions: { customSyntax: tailwind4 },
    rules: {
      "css/no-invalid-properties": ["error", { allowUnknownVariables: true }],
      "css/use-baseline": ["error", { available: "newly" }],
    },
  },
  {
    files: ["**/*.json"],
    language: "json/jsonc",
    plugins: { json },
    extends: [json.configs.recommended],
  },
  {
    files: ["**/*.md"],
    language: "markdown/gfm",
    plugins: { markdown },
    extends: [markdown.configs.recommended],
  },
  mdx.flat,
  prettier,
  {
    files: ["**/*.mdx"],
    rules: { "@stylistic/max-len": ["error", { code: 80 }] },
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx,astro}"],
    rules: {
      "no-nested-ternary": "error",
      "@stylistic/padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "import", next: "*" },
        { blankLine: "any", prev: "import", next: "import" },
        { blankLine: "always", prev: ["const", "let"], next: "*" },
        { blankLine: "any", prev: ["const", "let"], next: ["const", "let", "if"] },
        { blankLine: "always", prev: "*", next: ["multiline-const", "multiline-let"] },
        { blankLine: "always", prev: ["multiline-const", "multiline-let"], next: "*" },
        {
          blankLine: "always",
          prev: { selector: "VariableDeclaration[declarations.0.id.type='ObjectPattern']" },
          next: ["const", "let"],
        },
        { blankLine: "always", prev: "if", next: "*" },
        { blankLine: "always", prev: "*", next: "return" },
        { blankLine: "always", prev: "*", next: "function" },
        { blankLine: "always", prev: "function", next: "*" },
      ],
    },
  },
);
