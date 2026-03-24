/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { isServer }) => {
    config.resolve.alias.canvas = false;
    if (isServer) {
      // Prevent pdfjs-dist from being bundled in the server build
      config.externals = [...(config.externals || []), "pdfjs-dist"];
    }
    return config;
  },
};

export default nextConfig;
