import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse and mammoth are CommonJS document parsers that must run in the
  // Node runtime rather than be bundled by Turbopack.
  serverExternalPackages: ["pdf-parse", "mammoth"],
  typedRoutes: false,
};

export default nextConfig;
