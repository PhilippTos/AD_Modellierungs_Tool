// ESLint-Konfiguration (Flat Config). AD-Mod besteht aus klassischen Skripten ohne Modulsystem (läuft per Doppelklick
// über file://): jede Datei in app/lib hängt ihre Funktionen an das gemeinsame Objekt window.ADM, die Oberfläche in app/ui an ADM.app.
const js = require("@eslint/js");
const globals = require("globals");

const rules = {
  "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }],
  "no-empty": ["error", { allowEmptyCatch: true }],
  eqeqeq: ["error", "always", { null: "ignore" }],
  "no-var": "error",
  "prefer-const": ["error", { destructuring: "all" }],
};

module.exports = [
  { ignores: ["node_modules/**", "dist/**", "coverage/**", "_lokal/**", "export_datein/**", "Beispiel_Datein/**"] },
  js.configs.recommended,
  {
    files: ["app/**/*.js"],
    languageOptions: { ecmaVersion: 2023, sourceType: "script", globals: { ...globals.browser, ADM: "writable" } },
    rules,
  },
  {
    files: ["tests/**/*.js", "tools/**/*.js", "*.config.js", "eslint.config.js"],
    languageOptions: { ecmaVersion: 2023, sourceType: "commonjs", globals: { ...globals.node } },
    rules,
  },
];
