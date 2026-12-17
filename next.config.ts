import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/**": ["./냉동야채_자동발주_초기데이터_정리본.xlsx"],
  },
};

export default nextConfig;
