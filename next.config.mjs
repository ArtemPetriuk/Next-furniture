/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  async redirects() {
    // Стара заглушка дашборду: статистика тепер на головній адмінки
    return [{ source: "/dashboard", destination: "/admin", permanent: false }];
  },
};

export default nextConfig;
