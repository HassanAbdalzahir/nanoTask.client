import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Convert warnings to off - only errors will fail the build
      "@typescript-eslint/no-unused-vars": "error", // Keep as error
      "@typescript-eslint/no-explicit-any": "error", // Keep as error
      "react-hooks/exhaustive-deps": "warn", // Keep as warning (won't fail build)
      "@next/next/no-img-element": "warn", // Keep as warning (won't fail build)
      "react/no-unescaped-entities": "error", // Keep as error
      // All other warnings remain as warnings and won't fail the build
    },
  },
];

export default eslintConfig;
