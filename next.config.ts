import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  cacheComponents: true,
  logging: {
    incomingRequests: { ignore: [/^\/auth\/(callback|confirmar-correo)/, /^\/restablecimiento\?/] },
  },
  partialPrefetching: true,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
