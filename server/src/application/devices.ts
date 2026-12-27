import { DomainError } from '../domain/errors.ts';
import type { User } from '../domain/models.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { createDeviceRepository } from '../persistence/device-repository.ts';

const EXPO_TOKEN = /^Expo(nent)?PushToken\[[^\]\s]{1,200}\]$/;

export function createDeviceService(prisma: PrismaClient) {
  const devices = createDeviceRepository(prisma);
  return {
    async register(user: User, token: string): Promise<void> {
      if (!EXPO_TOKEN.test(token)) throw new DomainError('BAD_USER_INPUT', 'Token push inválido');
      await devices.assign(token, user.id);
    },
    unregister: (user: User, token: string) => devices.release(token, user.id),
  };
}

export type DeviceService = ReturnType<typeof createDeviceService>;
