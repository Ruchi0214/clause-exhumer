import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: the site is built to the `out/` folder with no server.
  output: "export",
  images: { unoptimized: true },

  // Intentionally omitted: `cacheComponents: true` and `partialPrefetching: true`.
  // Next.js 16.5 does not support either option with `output: "export"`, and
  // `partialPrefetching` also requires `cacheComponents`. Enabling them would
  // make `npm run build` fail.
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
