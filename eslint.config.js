import { FlatCompat } from "@eslint/eslintrc";
import tseslint from "typescript-eslint";
// @ts-ignore -- no types for this plugin

// A later config block replaces an earlier block's options for the same rule, so every block that
// sets no-restricted-imports builds them here, with the backend restrictions always included.
const BELOW_FEATURES = {
  group: ["~/features/*", "~/features/**", "**/features/*", "**/features/**", "~/app/*", "~/app/**"],
  message: "src/components, src/hooks and src/lib may not import feature slices or routes. Move the shared piece down instead.",
};
const BELOW_SHARED_UI = {
  group: ["~/components/*", "~/components/**", "~/hooks/*", "~/hooks/**"],
  message: "src/lib is the bottom layer and imports only src/lib.",
};

/** @param {...{ group: string[]; message: string }} layerPatterns */
function restrictImports(...layerPatterns) {
  return {
    paths: [
      {
        name: "openapi-fetch",
        message:
          "Only src/lib/api/ may use openapi-fetch. Add a function to src/lib/api/services/<tag>.ts instead.",
      },
    ],
    patterns: [
      {
        group: [
          "~/lib/api/generated",
          "~/lib/api/generated/*",
          "**/lib/api/generated",
          "**/lib/api/generated/*",
        ],
        message:
          "Import spec types from ~/lib/api/types (Schemas, Operations or a named alias) instead.",
      },
      ...layerPatterns,
    ],
  };
}

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

export default tseslint.config(
  {
    ignores: [".next", "src/lib/api/generated"],
  },
  ...compat.extends("next/core-web-vitals"),
  {
    files: ["**/*.ts", "**/*.tsx"],
    extends: [
      ...tseslint.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    rules: {
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/consistent-type-imports": [
        "warn",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
  {
    // Only src/lib/api/ talks to the Togeda backend. Everything else goes through its
    // services (server) or imports spec types from ~/lib/api/types (server and client).
    files: ["**/*.ts", "**/*.tsx"],
    ignores: ["src/lib/api/**"],
    rules: { "no-restricted-imports": ["error", restrictImports()] },
  },
  {
    // Shared UI and hooks sit below the feature slices (docs/web-app/ARCHITECTURE.md §3).
    files: ["src/components/**/*.{ts,tsx}", "src/hooks/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", restrictImports(BELOW_FEATURES)] },
  },
  {
    // lib/ is the bottom layer: it imports only lib/.
    files: ["src/lib/**/*.{ts,tsx}"],
    ignores: ["src/lib/api/**"],
    rules: { "no-restricted-imports": ["error", restrictImports(BELOW_FEATURES, BELOW_SHARED_UI)] },
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
  },
);
