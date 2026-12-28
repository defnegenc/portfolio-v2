import { fileURLToPath } from 'node:url'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // the word lists are read while building, and the page only gets numbers for them
  webpack(config) {
    config.module.rules.push({ test: /\.packed\.ts$/, enforce: 'pre', loader: fileURLToPath(new URL('./scripts/run-at-build.cjs', import.meta.url)) })
    return config
  },
  output: 'export',
  // its badge covers the buttons in the corner
  devIndicators: false,
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  images: {
    unoptimized: true,
  },
}
export default nextConfig
