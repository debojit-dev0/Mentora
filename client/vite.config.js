import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Search engine files and absolute link-preview URLs.
 * Always emits robots.txt (keeps /admin and /api out of search results). When SITE_URL is set at build
 * time (e.g. SITE_URL=https://mentora.example.com npm run build), it also adds the canonical URL, the
 * og:url / og:image / twitter:image tags (link previews need absolute URLs) and a sitemap.xml.
 * @param {string} rawSiteUrl Public URL of the deployed app, or empty.
 * @returns {import('vite').Plugin} Vite plugin.
 */
function seo(rawSiteUrl) {
  const siteUrl = /^https?:\/\//.test(rawSiteUrl || '') ? rawSiteUrl.replace(/\/+$/, '') : '';
  const image = `${siteUrl}/brand/og-image.png`;
  return {
    name: 'mentora-seo',
    transformIndexHtml() {
      if (!siteUrl) return [];
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: `${siteUrl}/` }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:url', content: `${siteUrl}/` }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:image', content: image }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'twitter:image', content: image }, injectTo: 'head' },
      ];
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Disallow: /admin', 'Disallow: /api/'];
      if (siteUrl) robots.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
      if (siteUrl) {
        const sitemap = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          `  <url><loc>${siteUrl}/</loc></url>`,
          '</urlset>',
          '',
        ].join('\n');
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), seo(env.SITE_URL)],
    server: { port: 5173, proxy: { '/ws': { target: 'ws://localhost:8080', ws: true }, '/healthz': 'http://localhost:8080' } },
    build: { outDir: 'dist' },
  };
});
