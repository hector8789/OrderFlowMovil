import { errors, jwtVerify, SignJWT } from 'jose';
import { DomainError } from '../domain/errors.ts';
import type { User } from '../domain/models.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { createUserRepository } from '../persistence/user-repository.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

export interface AuthConfig {
  secret: string;
  expiresIn: string;
}

const ALGORITHM = 'HS256';

export function createAuthService(prisma: PrismaClient, config: AuthConfig) {
  const users = createUserRepository(prisma);
  const key = new TextEncoder().encode(config.secret);
  // Se compara contra esta huella cuando el correo no existe, para que el tiempo
  // de respuesta no revele qué cuentas están registradas.
  const decoyHash = hashPassword('cuenta-inexistente');

  return {
    async login(email: string, password: string): Promise<{ token: string; user: User }> {
      const found = await users.findCredentials(email.trim().toLowerCase());
      const valid = await verifyPassword(password, found?.passwordHash ?? (await decoyHash));
      if (!found || !valid) {
        throw new DomainError('UNAUTHENTICATED', 'Correo o contraseña incorrectos');
      }
      const { passwordHash: _, ...user } = found;
      const token = await new SignJWT()
        .setProtectedHeader({ alg: ALGORITHM })
        .setSubject(user.id)
        .setIssuedAt()
        .setExpirationTime(config.expiresIn)
        .sign(key);
      return { token, user };
    },

    /** Devuelve null si el token falta, expiró o no es válido. El rol siempre se lee de la base. */
    async authenticate(authorization: string | undefined): Promise<User | null> {
      const token = authorization?.match(/^Bearer (.+)$/)?.[1];
      if (!token) return null;
      try {
        const { payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM] });
        return payload.sub ? await users.findById(payload.sub) : null;
      } catch (error) {
        if (error instanceof errors.JOSEError) return null;
        throw error;
      }
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
