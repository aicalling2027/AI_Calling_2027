import path from "node:path";
import type { NextConfig } from "next";

const workspaceRoot = path.resolve(__dirname, "..");

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  outputFileTracingRoot: workspaceRoot,
  allowedDevOrigins: [
    "**.run.app",
    "**.aistudio.google.com",
    "localhost",
    "127.0.0.1",
  ],
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Google accounts carry an avatar on lh3..lh6.googleusercontent.com; the
    // header renders it through next/image, so the host has to be allowed.
    remotePatterns: [{ protocol: "https", hostname: "*.googleusercontent.com" }],
  },
  turbopack: {
    // Next.js is hoisted to the workspace root node_modules.
    root: workspaceRoot,
  },
};

export default nextConfig;
