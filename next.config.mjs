/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // ONNX Runtime's browser bundle uses import.meta. Keep webpack's
  // production minifier from parsing that vendor bundle incorrectly.
  webpack(config, { dev, isServer }) {
    if (!dev && !isServer) {
      config.optimization.minimize = false;
    }
    return config;
  },
};
export default nextConfig;
