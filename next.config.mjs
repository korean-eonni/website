/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
    minimumCacheTTL: 2592000,
  },
  experimental: {
    // Admin "Add product" can submit up to 10 photos via a Server Action.
    // Next.js default body size for Server Actions is 1MB — far too small.
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
  // Serve the shop from ONE hostname. Both eonni.com.ua and www.eonni.com.ua used
  // to answer directly, and login cookies are bound to the exact host that set
  // them — so signing in on one and landing on the other (a bookmark, a search
  // result, a new tab) looked like being logged out. Also keeps duplicate URLs
  // out of search results, matching the canonical in the metadata.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.eonni.com.ua' }],
        destination: 'https://eonni.com.ua/:path*',
        permanent: true,
      },
      { source: '/brand/mediheal', destination: '/brands/mediheal', permanent: true },
      { source: '/brand/unove', destination: '/brands/unove', permanent: true },
      // Посилання з реклами в Instagram: одразу на головну, де перший постер показує
      // подарунок і умови. Мітки реклами (utm, fbclid) Next передає далі сам.
      { source: '/vita-c-gift', destination: '/?gift=1', permanent: false },
      // Блог тимчасово прибрано (15.12.2026): статті застаріли й радили бренди,
      // яких немає в магазині. Код сторінок лишився в src/app/blog — власниця
      // зробить блог заново; тоді досить прибрати ці два правила й повернути
      // посилання «Блог» у шапку, підвал, sitemap, «Про нас» і «Контакти».
      { source: '/blog', destination: '/', permanent: false },
      { source: '/blog/:slug*', destination: '/', permanent: false },
    ]
  },
};

export default nextConfig;
