import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // react-pdf's PDF engine (pdfkit) reads its built-in fonts from its own package folder at runtime,
  // so it must not be bundled, and those font files must ship with the server functions.
  serverExternalPackages: ["@react-pdf/renderer", "pdfkit"],
  outputFileTracingIncludes: { "/app/**": ["./node_modules/pdfkit/js/standard-fonts/**", "./node_modules/pdfkit/js/data/**"] },
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
  async redirects() {
    return [{ source: "/for-property-investment-companies", destination: "/for-institutional-landlords", permanent: true }];
  },
  async headers() {
    // Site-wide security headers (masterplan §13). The CSP is deliberately narrow (framing, plugins, base and form
    // targets) so it can't break Next.js scripts; script-src hardening needs nonces and is listed in the launch report.
    const security = [
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.paystack.com" },
    ];
    return [
      { source: "/:path*", headers: security },
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      { source: "/admin", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Frame-Options", value: "DENY" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default nextConfig;
