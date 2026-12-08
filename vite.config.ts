import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-absolute-og-urls',
        transformIndexHtml(html: string): string {
          const candidates = [
            process.env.APP_URL,
            process.env.VITE_APP_URL,
            process.env.VERCEL_PROJECT_PRODUCTION_URL
              ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
              : undefined,
            process.env.VERCEL_BRANCH_URL
              ? `https://${process.env.VERCEL_BRANCH_URL}`
              : undefined,
            process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
          ];
          const resolved = candidates.find(
            (v): v is string =>
              Boolean(v && v.trim().startsWith('http') && !v.includes('MY_APP_URL'))
          );
          if (!resolved) return html;
          const origin = resolved.trim().replace(/\/$/, '');
          const ogImage = `${origin}/og-preview.png`;
          return html
            .replace(
              /(<meta\s+property="og:image"\s+content=")[^"]*(")/s,
              `$1${ogImage}$2`
            )
            .replace(
              /(<meta\s+property="og:image:secure_url"\s+content=")[^"]*(")/s,
              `$1${ogImage}$2`
            )
            .replace(
              /(<meta\s+property="og:url"\s+content=")[^"]*(")/s,
              `$1${origin}/$2`
            )
            .replace(
              /(<meta\s+name="twitter:image"\s+content=")[^"]*(")/s,
              `$1${ogImage}$2`
            );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
