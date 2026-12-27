import { Expo, type ExpoPushErrorReceipt } from 'expo-server-sdk';
import type { PushGateway, PushMessage, PushResult } from '../application/notification-dispatcher.ts';

type Failure = Exclude<PushResult, { kind: 'accepted' | 'retry' }>;

const toFailure = ({ message, details }: ExpoPushErrorReceipt): Failure =>
  details?.error === 'DeviceNotRegistered' ? { kind: 'deviceGone' } : { kind: 'failed', message };

export function createExpoPushGateway(accessToken: string | undefined): PushGateway {
  const expo = new Expo(accessToken ? { accessToken } : {});

  async function sendChunk(messages: PushMessage[]): Promise<PushResult[]> {
    try {
      const tickets = await expo.sendPushNotificationsAsync(
        messages.map(({ token, title, body, path }) => ({
          to: token,
          title,
          body,
          sound: 'default',
          channelId: 'default',
          data: { path },
        })),
      );
      return tickets.map((ticket): PushResult => {
        if (ticket.status === 'ok') return { kind: 'accepted', ticketId: ticket.id };
        return ticket.details?.error === 'MessageRateExceeded' ? { kind: 'retry' } : toFailure(ticket);
      });
    } catch (error) {
      console.error('No se pudo contactar a Expo; se reintentará', error);
      return messages.map(() => ({ kind: 'retry' }));
    }
  }

  return {
    async send(messages) {
      const results: PushResult[] = [];
      for (let start = 0; start < messages.length; start += Expo.pushNotificationChunkSizeLimit) {
        results.push(...(await sendChunk(messages.slice(start, start + Expo.pushNotificationChunkSizeLimit))));
      }
      return results;
    },

    async getReceipts(ticketIds) {
      const receipts = new Map<string, Failure | { kind: 'delivered' }>();
      for (const chunk of expo.chunkPushNotificationReceiptIds(ticketIds)) {
        for (const [id, receipt] of Object.entries(await expo.getPushNotificationReceiptsAsync(chunk))) {
          receipts.set(id, receipt.status === 'ok' ? { kind: 'delivered' } : toFailure(receipt));
        }
      }
      return receipts;
    },
  };
}
