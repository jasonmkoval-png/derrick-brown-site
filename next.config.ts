import type { NextConfig } from "next";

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
