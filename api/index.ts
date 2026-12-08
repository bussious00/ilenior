import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server/app.ts';

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const rewrittenPath = parsed.searchParams.get('__path');
      if (rewrittenPath !== null) {
        parsed.searchParams.delete('__path');
        const qs = parsed.searchParams.toString();
        const normalizedSubpath = rewrittenPath.replace(/^\/+/, '');
        req.url = `/api${normalizedSubpath ? `/${normalizedSubpath}` : ''}${qs ? `?${qs}` : ''}`;
      }
    } catch {
      // Keep original req.url if parsing fails
    }
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
