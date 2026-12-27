import { setTimeout as sleep } from 'node:timers/promises';
import { env } from '../src/env.ts';
import { createExpoPushGateway } from '../src/infrastructure/expo-push-gateway.ts';
import { createPrisma } from '../src/persistence/prisma.ts';

/**
 * Envía un aviso a los teléfonos de una cuenta y muestra la respuesta de Expo.
 * Sirve para separar un problema de credenciales de uno de la app.
 */
const RECEIPT_CHECKS = 6;
const RECEIPT_WAIT_MS = 10_000;

const email = process.argv[2] ?? 'ana@orderflow.demo';
const prisma = createPrisma(env.DATABASE_URL);
const devices = await prisma.pushDevice.findMany({ where: { user: { email } }, select: { token: true } });
await prisma.$disconnect();

if (devices.length === 0) {
  console.error(`${email} no tiene teléfonos registrados. Entra con esa cuenta, abre Pedidos y toca "Activar avisos".`);
  process.exit(1);
}

const gateway = createExpoPushGateway(env.EXPO_ACCESS_TOKEN);
const results = await gateway.send(
  devices.map(({ token }) => ({
    token,
    title: 'Prueba de OrderFlow',
    body: 'Si lees esto, los avisos push funcionan.',
    path: '/orders',
  })),
);

const pending = new Set<string>();
let failed = false;
for (const result of results) {
  if (result.kind === 'accepted') pending.add(result.ticketId);
  else {
    failed = true;
    console.error('Expo no aceptó el aviso:', result.kind === 'failed' ? result.message : result.kind);
  }
}

for (let check = 0; pending.size > 0 && check < RECEIPT_CHECKS; check += 1) {
  console.log(`Aceptado por Expo. Esperando la entrega de ${pending.size}…`);
  await sleep(RECEIPT_WAIT_MS);
  for (const [id, receipt] of await gateway.getReceipts([...pending])) {
    pending.delete(id);
    if (receipt.kind === 'delivered') console.log('Entregado a Google o Apple. Revisa el teléfono.');
    else {
      failed = true;
      console.error('No se entregó:', receipt.kind === 'failed' ? receipt.message : 'el teléfono ya no está registrado');
    }
  }
}
if (pending.size > 0) console.log('Expo aún no confirma la entrega. Puede tardar varios minutos.');
process.exit(failed ? 1 : 0);
