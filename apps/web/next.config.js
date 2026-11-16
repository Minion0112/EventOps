/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@event-ops/config', '@event-ops/shared'],
};

module.exports = nextConfig;
