import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createApiApp, injectAbsoluteOgUrls, resolveOrigin } from './server/app.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = createApiApp();

  // Serve public assets (og-preview.png, favicons, uploads)
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, { index: false }));
  }

  // Frontend Vite / Static Integration
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const withOg = injectAbsoluteOgUrls(transformed, resolveOrigin(req, PORT));
        res.status(200).set({ 'Content-Type': 'text/html' }).end(withOg);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const distIndex = path.join(distDir, 'index.html');
      if (fs.existsSync(distIndex)) {
        const html = fs.readFileSync(distIndex, 'utf8');
        res
          .status(200)
          .set({ 'Content-Type': 'text/html' })
          .end(injectAbsoluteOgUrls(html, resolveOrigin(req, PORT)));
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ilenior studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
