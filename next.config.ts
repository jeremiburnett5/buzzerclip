import type { NextConfig } from "next";

// Every page reads live local data, so Cache Components stays off. It would also keep
// hidden pages mounted, which is unwanted for the camera screen.
const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // The media folder is runtime data, not something to trace into the build.
  outputFileTracingExcludes: { "/*": ["./data/**", "./.testdata/**", "./public/demo/**"] },
  // The sample team is read at startup, so it has to travel with the build.
  outputFileTracingIncludes: { "/*": ["./sample/**"] },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
