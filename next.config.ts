import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // The image runs .next/standalone with node; see Dockerfile.
  output: "standalone",
  // The link preview reads these fonts from disk at run time.
  outputFileTracingIncludes: {
    "/n/[id]/opengraph-image": [
      "./node_modules/@fontsource/gaegu/files/gaegu-latin-*-normal.woff",
      "./node_modules/@fontsource/huninn/files/huninn-chinese-traditional-400-normal.woff",
    ],
  },
}

export default nextConfig
