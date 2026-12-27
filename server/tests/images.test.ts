import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { createHttpApp } from '../src/http/app.ts';
import { createLocalStorage } from '../src/infrastructure/image-storage.ts';
import { execute, prisma, resetDatabase, server, services, storedImages } from './harness.ts';

let http: Server;
let baseUrl: string;
let dir: string;
let world: Awaited<ReturnType<typeof resetDatabase>>;
let product: Awaited<ReturnType<typeof world.createProduct>>;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'orderflow-'));
  await server.start();
  http = createServer(createHttpApp({ server, services, localImagesDir: dir }));
  await new Promise<void>((resolve) => http.listen(0, resolve));
  baseUrl = `http://localhost:${(http.address() as AddressInfo).port}`;
});
beforeEach(async () => {
  storedImages.clear();
  world = await resetDatabase();
  product = await world.createProduct('Café', 10);
});
afterAll(async () => {
  await new Promise((resolve) => http.close(resolve));
  await server.stop();
  await rm(dir, { recursive: true });
  await prisma.$disconnect();
});

const photo = (color: string) =>
  sharp({ create: { width: 1600, height: 1200, channels: 3, background: color } })
    .withExif({ IFD0: { Copyright: 'dato-privado' } })
    .jpeg()
    .toBuffer();

async function upload(email: string | null, body: Buffer, type = 'image/jpeg', id = product.id) {
  const token = email && (await services.auth.login(email, 'demo1234')).token;
  return fetch(`${baseUrl}/products/${id}/image`, {
    method: 'POST',
    headers: { 'content-type': type, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: new Uint8Array(body),
  });
}

test('convierte la foto a WebP, la reduce, le quita metadatos y la publica en el catálogo', async () => {
  const response = await upload('admin@test.mx', await photo('red'));
  expect(response.status).toBe(200);
  const { imageUrl } = (await response.json()) as { imageUrl: string };

  const [stored] = [...storedImages.values()];
  const metadata = await sharp(stored).metadata();
  expect(metadata).toMatchObject({ format: 'webp', width: 800, height: 600 });
  expect(metadata.exif).toBeUndefined();
  expect((await execute(world.ana, '{ products(first: 1) { nodes { imageUrl } } }')).data).toEqual({
    products: { nodes: [{ imageUrl }] },
  });
});

test('al cambiar la foto cambia la URL y se borra la anterior', async () => {
  const urls = [];
  for (const color of ['red', 'blue', 'blue']) {
    urls.push(((await (await upload('admin@test.mx', await photo(color))).json()) as { imageUrl: string }).imageUrl);
  }
  expect(urls[0]).not.toBe(urls[1]);
  expect(urls[1]).toBe(urls[2]);
  expect(storedImages.size).toBe(1);
});

test('solo un administrador puede subir fotos', async () => {
  const image = await photo('red');
  expect((await upload(null, image)).status).toBe(401);
  expect((await upload('ana@test.mx', image)).status).toBe(403);
  expect(storedImages.size).toBe(0);
});

test.each([
  ['texto con extensión de imagen', Buffer.from('no soy una foto'), 'image/jpeg', 400],
  ['un SVG, que podría contener código', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), 'image/svg+xml', 400],
  ['otro tipo de contenido', Buffer.from('{}'), 'application/pdf', 400],
  ['más de 8 MB', Buffer.alloc(9 * 1024 * 1024), 'image/jpeg', 413],
])('rechaza %s', async (_name, body, type, status) => {
  expect((await upload('admin@test.mx', body, type)).status).toBe(status);
  expect(storedImages.size).toBe(0);
});

test('un producto inexistente no guarda nada', async () => {
  expect((await upload('admin@test.mx', await photo('red'), 'image/jpeg', 'x')).status).toBe(400);
  expect(storedImages.size).toBe(0);
});

test('el almacén local guarda, publica y borra archivos', async () => {
  const storage = createLocalStorage(dir);
  await storage.save('a.webp', Buffer.from('foto'));
  const response = await fetch(baseUrl + storage.urlFor('a.webp'));
  expect(await response.text()).toBe('foto');
  expect(response.headers.get('cache-control')).toContain('immutable');
  await storage.remove('a.webp');
  expect(await readdir(dir)).toEqual([]);
  expect((await fetch(baseUrl + storage.urlFor('a.webp'))).status).toBe(404);
});

test('GraphQL sigue respondiendo por HTTP', async () => {
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: '{ me { id } }' }),
  });
  expect(await response.json()).toMatchObject({ errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] });
});
