/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Build mandiri untuk Docker: image kecil tanpa seluruh node_modules.
  output: "standalone",
};

export default nextConfig;
