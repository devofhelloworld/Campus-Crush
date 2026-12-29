import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;
  const tunnelOrigin = process.env.DEV_TUNNEL_ORIGIN;
  const backend = isDev ? 'http://127.0.0.1:4000' : 'https://mutual-hf0d.onrender.com';
  return {
    transpilePackages: ['@campus-crush/shared'],
    ...(isDev && tunnelOrigin ? { allowedDevOrigins: [new URL(tunnelOrigin).hostname] } : {}),
    async rewrites() {
      return [{ source: '/backend/:path*', destination: `${backend}/:path*` }];
    },
  };
}
