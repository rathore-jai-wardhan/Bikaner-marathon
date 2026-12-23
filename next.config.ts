import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Let browsers keep images and logos from /public for 7 days instead of re-checking them on
  // every page load (each re-check counts as a Vercel CDN request). If you ever replace an image
  // and need everyone to see it at once, give the new file a new name.
  async headers() {
    return [
      {
        source: "/:path*\\.(webp|png|jpg|jpeg|svg|ico|gif|avif)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" },
        ],
      },
    ];
  },
};

export default nextConfig;
