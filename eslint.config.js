import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
    { ignores: ["dist/", "node_modules/", ".tmp-upstream/", "local-assets/"] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ["src/**/*.ts", "vite.config.ts"],
        languageOptions: { globals: globals.browser },
        rules: {
            "@typescript-eslint/consistent-type-imports": "error",
            "@typescript-eslint/no-explicit-any": "error",
            "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
            "no-console": ["warn", { allow: ["warn", "error", "info"] }]
        }
    },
    {
        // Architecture rule (AGENTS.md §2): UI never touches Babylon or babylon-mmd.
        files: ["src/ui/**/*.ts"],
        rules: {
            "no-restricted-imports": ["error", {
                patterns: [
                    { group: ["@babylonjs/*", "babylon-mmd", "babylon-mmd/*"], message: "ui/ must not import Babylon/babylon-mmd (AGENTS.md §2.1)." },
                    { group: ["**/scene/*", "**/loaders/*", "**/rendering/*", "**/features/*"], message: "ui/ talks to app/ only (AGENTS.md §2.2)." }
                ]
            }]
        }
    },
    {
        files: ["src/shared/**/*.ts"],
        rules: {
            "no-restricted-imports": ["error", {
                patterns: [{ group: ["../app/*", "../scene/*", "../loaders/*", "../rendering/*", "../ui/*"], message: "shared/ must not import other src folders." }]
            }]
        }
    },
    {
        files: ["scripts/**/*.mjs"],
        // screenshot.mjs passes callbacks to page.evaluate(), which run in the browser.
        languageOptions: { globals: { ...globals.node, ...globals.browser } }
    }
);
