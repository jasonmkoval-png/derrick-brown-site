import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't announce "X-Powered-By: Next.js" on every response.
  poweredByHeader: false,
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

  // Security headers sent with every page and API response.
  //   - X-Frame-Options / frame-ancestors: other sites can't load these pages
  //     inside a hidden frame (stops "clickjacking", e.g. on /admin).
  //     YouTube videos inside THE CODE still work: this only controls who may
  //     frame THIS site, not what this site shows.
  //   - nosniff: browsers don't guess file types (a disguised file can't run as code).
  //   - Referrer-Policy: other sites only see "derrick-brown-site.vercel.app",
  //     never the full address (e.g. the Stripe session id on /book/confirmation).
  //   - Permissions-Policy: camera, microphone and location are switched off.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },

  // THE CODE (Virtual Programs) lives as untouched static files in
  // public/programs/. Its pages use relative links ("shoot.html"), which only
  // resolve correctly when the browser URL is inside /programs/. So the bare
  // folder URLs *redirect* (not rewrite) to the real home file.
  async redirects() {
    return [
      { source: "/programs", destination: "/programs/index.html", permanent: false },
      { source: "/programs/", destination: "/programs/index.html", permanent: false },
    ];
  },
};

export default nextConfig;
