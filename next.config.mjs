/** @type {import('next').NextConfig} */
const nextConfig = {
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
