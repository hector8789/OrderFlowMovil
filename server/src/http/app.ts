import { expressMiddleware } from '@as-integrations/express5';
import type { ApolloServer } from '@apollo/server';
import cors from 'cors';
import express, { type ErrorRequestHandler, type Express, type RequestHandler } from 'express';
import { requireAdmin } from '../application/authorization.ts';
import { DomainError, type DomainErrorCode } from '../domain/errors.ts';
import { requireUser, type GraphQLContext, type Services } from '../graphql/context.ts';
import { LOCAL_IMAGES_PATH } from '../infrastructure/image-storage.ts';

const MAX_IMAGE_SIZE = '8mb';

const HTTP_STATUS: Record<DomainErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  BAD_USER_INPUT: 400,
  IDEMPOTENCY_MISMATCH: 409,
  INVALID_STATE: 409,
};

interface HttpAppOptions {
  server: ApolloServer<GraphQLContext>;
  services: Services;
  localImagesDir: string | null;
}

export function createHttpApp({ server, services, localImagesDir }: HttpAppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());

  if (localImagesDir) {
    app.use(
      LOCAL_IMAGES_PATH,
      express.static(localImagesDir, { immutable: true, maxAge: '1y', index: false, fallthrough: false }),
    );
  }

  const adminOnly: RequestHandler = async (req, res, next) => {
    const user = await services.auth.authenticate(req.headers.authorization);
    // Se comprueba antes de leer el archivo, para no recibir megabytes de quien no tiene permiso.
    requireAdmin(requireUser({ user, services }));
    res.locals.user = user;
    next();
  };

  // Fuera de GraphQL: el cuerpo es la foto tal cual, sin base64 ni multipart.
  app.post(
    '/products/:id/image',
    adminOnly,
    express.raw({ type: 'image/*', limit: MAX_IMAGE_SIZE }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body)) throw new DomainError('BAD_USER_INPUT', 'Envía la foto con Content-Type image/*');
      const product = await services.images.setProductImage(res.locals.user, String(req.params.id), req.body);
      res.json({ id: product.id, imageUrl: product.imageKey && services.images.urlFor(product.imageKey) });
    },
  );

  app.use(
    '/',
    express.json({ limit: '1mb' }),
    expressMiddleware(server, {
      context: async ({ req }) => ({ user: await services.auth.authenticate(req.headers.authorization), services }),
    }),
  );
  app.use(handleError);
  return app;
}

const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof DomainError) {
    res.status(HTTP_STATUS[error.code]).json({ code: error.code, message: error.message });
    return;
  }
  // Errores de Express, como un cuerpo demasiado grande o un archivo que no existe.
  const status = error instanceof Error && 'status' in error ? Number(error.status) : 500;
  if (status >= 400 && status < 500) {
    const message = status === 413 ? `La foto pesa más de ${MAX_IMAGE_SIZE}` : 'Solicitud inválida';
    res.status(status).json({ code: 'BAD_REQUEST', message });
    return;
  }
  console.error(error);
  res.status(500).json({ code: 'INTERNAL_SERVER_ERROR', message: 'Error interno del servidor' });
};
