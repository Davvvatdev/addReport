import type { NextConfig } from 'next';
import withSerwistInit from '@serwist/next';

const withSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV === 'development',
});

const nextConfig: NextConfig = {
  output: 'standalone',
  // در موبایل، نشانگر روی تنظیمات پروفایل یا نوار پایین قرار می‌گیرد.
  devIndicators: false,
  experimental: {
    cpus: 1,
  },
};

export default withSerwist(nextConfig);
