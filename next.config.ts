import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable standalone output for Docker optimization
  output: "standalone",
  // ESLint configuration
  // Note: Next.js automatically treats warnings differently from errors
  // Warnings will be shown but won't fail the build
  // Only errors will cause the build to fail
  eslint: {
    // Only fail on ESLint errors, not warnings
    ignoreDuringBuilds: false, // false = check for errors (warnings are automatically ignored)
  },
  // TypeScript configuration
  typescript: {
    // Only fail on TypeScript errors, not warnings
    ignoreBuildErrors: false, // false = check for errors (warnings are automatically ignored)
  },
};

export default nextConfig;
