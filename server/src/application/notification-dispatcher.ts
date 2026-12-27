import type { PrismaClient } from '../generated/prisma/client.ts';
import { createDeviceRepository } from '../persistence/device-repository.ts';
import { createNotificationRepository } from '../persistence/notification-repository.ts';

export interface PushMessage {
  token: string;
  title: string;
  body: string;
  path: string;
}

export type PushResult =
  | { kind: 'accepted'; ticketId: string }
  | { kind: 'deviceGone' }
  /** Expo está caído o pidió bajar el ritmo. */
  | { kind: 'retry' }
  /** Mal configurado o mensaje inválido: reintentar no ayuda. */
  | { kind: 'failed'; message: string };

export interface PushGateway {
  /** Devuelve un resultado por mensaje, en el mismo orden. */
  send(messages: PushMessage[]): Promise<PushResult[]>;
  /** Omite los comprobantes que todavía no están listos. */
  getReceipts(ticketIds: string[]): Promise<Map<string, Exclude<PushResult, { kind: 'accepted' | 'retry' }> | { kind: 'delivered' }>>;
}

const BATCH_SIZE = 100;
const MAX_ATTEMPTS = 6;
const CLAIM_MS = 2 * 60_000;
const MINUTE_MS = 60_000;
const RECEIPT_BATCH_SIZE = 1_000;
/** Expo recomienda esperar 15 minutos y borra los comprobantes a las 24 horas. */
const RECEIPT_READY_MS = 15 * MINUTE_MS;
const RECEIPT_EXPIRES_MS = 24 * 60 * MINUTE_MS;

export function createNotificationDispatcher(prisma: PrismaClient, gateway: PushGateway, now: () => number = Date.now) {
  const notifications = createNotificationRepository(prisma);
  const devices = createDeviceRepository(prisma);

  return {
    async sendPending(): Promise<void> {
      const batch = await notifications.claimPending(BATCH_SIZE, new Date(now()), new Date(now() + CLAIM_MS));
      if (batch.length === 0) return;

      const outgoing = batch.flatMap(({ id, title, body, path, tokens }) =>
        tokens.map((token) => ({ notificationId: id, message: { token, title, body, path } })),
      );
      const results = outgoing.length > 0 ? await gateway.send(outgoing.map(({ message }) => message)) : [];

      const tickets: Array<{ id: string; token: string }> = [];
      const goneTokens: string[] = [];
      const accepted = new Set<string>();
      const toRetry = new Set<string>();
      outgoing.forEach(({ notificationId, message }, index) => {
        const result = results[index] ?? { kind: 'retry' };
        if (result.kind === 'accepted') {
          accepted.add(notificationId);
          tickets.push({ id: result.ticketId, token: message.token });
        } else if (result.kind === 'retry') toRetry.add(notificationId);
        else if (result.kind === 'deviceGone') goneTokens.push(message.token);
        else console.error('Expo rechazó una notificación:', result.message);
      });

      await notifications.saveTickets(tickets);
      await devices.removeTokens(goneTokens);

      for (const { id, attempts } of batch) {
        // Si ya llegó a uno de sus teléfonos no se repite: un aviso doble molesta más que uno faltante.
        const retry = toRetry.has(id) && !accepted.has(id) && attempts < MAX_ATTEMPTS;
        await notifications.schedule([id], retry ? new Date(now() + MINUTE_MS * 2 ** (attempts - 1)) : null);
      }
    },

    /** Un "ok" al enviar solo dice que Expo lo recibió; el comprobante dice si el teléfono sigue activo. */
    async checkReceipts(): Promise<void> {
      const tickets = await notifications.findTicketsBefore(new Date(now() - RECEIPT_READY_MS), RECEIPT_BATCH_SIZE);
      if (tickets.length === 0) return;
      const receipts = await gateway.getReceipts(tickets.map(({ id }) => id));

      const goneTokens: string[] = [];
      const finished: string[] = [];
      for (const { id, token, createdAt } of tickets) {
        const receipt = receipts.get(id);
        if (receipt?.kind === 'deviceGone') goneTokens.push(token);
        if (receipt?.kind === 'failed') console.error('No se entregó una notificación:', receipt.message);
        if (receipt || createdAt.getTime() < now() - RECEIPT_EXPIRES_MS) finished.push(id);
      }
      await devices.removeTokens(goneTokens);
      await notifications.deleteTickets(finished);
    },
  };
}
