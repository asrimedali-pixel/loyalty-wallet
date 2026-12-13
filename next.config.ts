import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Tells next-intl where the per-request language settings live.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The wallet cards read the Yamouri icon from public/brand/ (see src/lib/wallet/images.ts).
  outputFileTracingIncludes: {
    "/api/wallet/**": ["./public/brand/yamouri-icon.png"],
    "/api/passkit/**": ["./public/brand/yamouri-icon.png"],
  },
  experimental: {
    serverActions: {
      // Logos are resized in the browser first; this leaves room for them.
      bodySizeLimit: "3mb",
    },
  },
};

export default withNextIntl(nextConfig);
