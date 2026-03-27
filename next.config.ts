import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "cheerio",
    "playwright",
    "puppeteer",
    "better-sqlite3",
    "@libsql/client",
    "@libsql/core",
    "@libsql/hrana-client",
    "@libsql/isomorphic-ws",
    "@prisma/adapter-libsql",
    "@prisma/driver-adapter-utils",
  ],
};

export default nextConfig;
