import { fileURLToPath, URL } from "node:url";

export default {
  outputFileTracingRoot: fileURLToPath(new URL("../../", import.meta.url)),
  devIndicators: false,
  poweredByHeader: false,
  transpilePackages: ["@oruvi/config"],
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "Netlify-CDN-Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; img-src 'self' data:; connect-src 'self'",
          },
        ],
      },
    ];
  },
};
