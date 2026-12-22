import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Separate cache for isolated integration tests; production keeps the default.
  distDir: process.env.NODE_ENV === 'development' ? process.env.AMES_QA_DIST_DIR || '.next' : '.next',
  transpilePackages: ["ames-engine"],
  // Development only: also serve the app's scripts when it is opened at 127.0.0.1 or from a phone on the same Wi-Fi
  // (192.168.x.x). Next.js otherwise blocks them, and the page shows without jewellery and ignores taps.
  allowedDevOrigins: ['127.0.0.1', '192.168.*.*', '10.*.*.*'],
  ...(process.env.AMES_QA_LOW_MEMORY === '1' ? { experimental: { cpus: 1 } } : {}),
  // Private jobs, editable art and review evidence are not runtime website assets.
  outputFileTracingExcludes: { "/*": [
    "./.ames-cad/**/*", "./source-assets/**/*", "./docs/qa/**/*", "./share/**/*",
    // Server code reads only JSON under public/ (Chat, Boutique and media contracts); models, pictures, light
    // and video are served as static files, so they stay out of the functions (Hobby allows 12 functions).
    "./public/**/*.{glb,gltf,bin,webp,avif,png,jpg,jpeg,hdr,mp4,webm,task,wasm}",
  ] },
  // Models, posters and studio light change by new file names (watch-v2.glb ...), so
  // browsers may keep them a week and refresh in the background after that. The JSON
  // indexes stay uncached so new pieces appear at once.
  // A wishlist kept on a phone remembers each design's earlier picture: it opens as today's photograph.
  // An old saved chat may still name one of the iced watch's first models or pictures: it opens today's.
  async redirects() { return [{ source: '/ames-engine/ames-iced-watch/web/watch.glb', destination: '/ames-engine/ames-iced-watch/web/watch-iced-v3.glb', permanent: false }, { source: '/ames-engine/ames-iced-watch/web/watch-v:old([2-9]).glb', destination: '/ames-engine/ames-iced-watch/web/watch-iced-v3.glb', permanent: false }, { source: '/ames-engine/ames-iced-watch/web/poster-v:old([1-5]).webp', destination: '/ames-engine/ames-iced-watch/web/poster-v8.webp', permanent: false }, { source: '/atelier/designs/:code/tile-v4.webp', destination: '/atelier/designs/:code/tile-v5.webp', permanent: false }]; },
  async headers() {
    return [{ source: '/ames-engine/:path(.*\\.(?:glb|webp|hdr|jpg|png))', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
      // Hand and face tracking for try-on: versioned file names (hand-v1.task …), kept a week like the models.
      { source: '/hand-tracking/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
      // The intro film, silk backgrounds and other site pictures keep their names when replaced, so browsers keep
      // them a day and refresh quietly in the background after that, instead of downloading them on every visit.
      { source: '/:dir(intro|models|atelier|portrait-twin|hand-twin|vendor)/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }] },
      { source: '/:file([^/]+\\.(?:webp|png|jpg|mp4))', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }] }];
  },
};

export default nextConfig;
