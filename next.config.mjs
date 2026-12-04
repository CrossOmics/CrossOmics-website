/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [{ source: "/community/bounties/:path*", destination: "/community/requests/:path*", permanent: true }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" }
    ]
  }
};

export default nextConfig;
