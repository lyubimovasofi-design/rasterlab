import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import swaggerUi from 'swagger-ui-express';
import { config, ROOT_DIR } from './config.js';
import { router } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

/** Фабрика Express-приложения (отдельно от listen — удобно для тестов). */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // За nginx адрес клиента берётся из X-Forwarded-For (нужно ограничителю частоты входа)
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
        },
      },
    }),
  );
  if (config.env !== 'production') app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: config.maxBodySize }));

  // Документация API (OpenAPI 3 / Swagger UI)
  const spec = YAML.parse(fs.readFileSync(path.join(ROOT_DIR, 'openapi.yaml'), 'utf8'));
  app.get('/api/openapi.json', (_req, res) => res.json(spec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'RasterLab API' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', router);
  app.use('/api', notFoundHandler);

  // Собранный клиент (SPA): все не-API маршруты отдают index.html
  if (fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(config.clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
