/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  output: 'standalone', // Enable standalone output for Docker
  env: {
    AWS_REGION: process.env.AWS_REGION || 'us-east-1',
    GAMES_TABLE_NAME: process.env.GAMES_TABLE_NAME,
    MOVES_TABLE_NAME: process.env.MOVES_TABLE_NAME,
    NODE_ENV: process.env.NODE_ENV || 'production',
  },
}

module.exports = nextConfig
