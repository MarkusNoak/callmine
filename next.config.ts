import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Mallarna under /integritet/dokument läses från docs/juridik/ när sidan visas.
  outputFileTracingIncludes: {
    "/integritet/dokument/*": ["./docs/juridik/**/*.md"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
