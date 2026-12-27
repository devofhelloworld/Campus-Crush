import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@campus-crush/shared'],
  async rewrites() {
    return [
      {
        source: '/backend/:path*',
        destination: 'https://mutual-hf0d.onrender.com/:path*',
      },
    ];
  },
};

export default nextConfig;