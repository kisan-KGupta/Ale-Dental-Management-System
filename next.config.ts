import type { NextConfig } from "next";

const EMBED_ALLOWED_ANCESTORS = "'self' https://bhupusainikwebsite.vercel.app";

const nextConfig: NextConfig = {
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/((?!embed/book).*)",
        headers: [
          { key: "Content-Security-Policy", value: "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/embed/book",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `base-uri 'none'; object-src 'none'; frame-ancestors ${EMBED_ALLOWED_ANCESTORS}; form-action 'self'`,
          },
        ],
      },
      ...["/app/live-dashboard", "/app/live-doctors", "/upload-card"].map(source => ({
        source,
        headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }],
      })),
    ];
  },
};
export default nextConfig;
