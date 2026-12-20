import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  { ignores: [".next/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // The journal serves pre-compressed photos via private signed URLs and local blob previews.
      "@next/next/no-img-element": "off",
    },
  },
];

export default config;
