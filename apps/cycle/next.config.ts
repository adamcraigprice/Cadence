import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/db", "@repo/auth", "@repo/ui"],
  serverExternalPackages: ["@prisma/client"],
};

export default nextConfig;
