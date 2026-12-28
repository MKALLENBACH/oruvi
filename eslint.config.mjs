import js from "@eslint/js";

export default [
  { ignores: ["**/dist/**", "**/coverage/**", "**/.turbo/**", "**/.next/**"] },
  js.configs.recommended,
];
