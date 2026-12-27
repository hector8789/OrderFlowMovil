import { readFile } from 'node:fs/promises';
import { createImageService } from '../src/application/images.ts';
import { hashPassword } from '../src/application/passwords.ts';
import { env } from '../src/env.ts';
import type { User } from '../src/domain/models.ts';
import { createImageStorage } from '../src/infrastructure/image-storage.ts';
import { createPrisma } from '../src/persistence/prisma.ts';

const DEMO_PASSWORD = 'demo1234';
const IVA = 1600;
const EXENTO = 0;

// [nombre, precio en centavos, impuesto, existencias]
const CATALOG: Record<string, Array<[string, number, number, number]>> = {
  Abarrotes: [
    ['Aceite de maíz 1 L', 4250, EXENTO, 180],
    ['Arroz blanco 1 kg', 2890, EXENTO, 240],
    ['Atún en agua 140 g', 1950, EXENTO, 300],
    ['Avena en hojuelas 800 g', 3490, EXENTO, 90],
    ['Azúcar estándar 1 kg', 2650, EXENTO, 260],
    ['Frijol negro 1 kg', 3890, EXENTO, 150],
    ['Harina de trigo 1 kg', 2190, EXENTO, 200],
    ['Mayonesa 390 g', 4690, EXENTO, 85],
    ['Pasta espagueti 500 g', 1490, EXENTO, 320],
    ['Puré de tomate 210 g', 890, EXENTO, 400],
    ['Sal de mesa 1 kg', 1390, EXENTO, 175],
    ['Salsa cátsup 397 g', 2990, EXENTO, 110],
  ],
  Bebidas: [
    ['Agua mineral 600 ml', 1490, IVA, 240],
    ['Agua natural 1.5 L', 1390, EXENTO, 360],
    ['Café molido 454 g', 12900, EXENTO, 60],
    ['Café soluble 200 g', 11850, EXENTO, 5],
    ['Jugo de naranja 1 L', 3150, IVA, 95],
    ['Refresco de cola 2 L', 3490, IVA, 280],
    ['Refresco de toronja 600 ml', 1790, IVA, 210],
    ['Té helado de limón 500 ml', 1890, IVA, 130],
  ],
  Botanas: [
    ['Cacahuates japoneses 180 g', 2790, IVA, 140],
    ['Chocolate de barra 40 g', 1690, IVA, 190],
    ['Galletas de avena 300 g', 3390, IVA, 105],
    ['Galletas saladas 137 g', 1890, IVA, 160],
    ['Mezcla de nueces 200 g', 8990, IVA, 8],
    ['Palomitas para microondas 85 g', 1590, IVA, 220],
    ['Papas fritas 170 g', 4990, IVA, 120],
    ['Totopos de maíz 300 g', 3690, IVA, 98],
  ],
  'Cuidado personal': [
    ['Champú 750 ml', 7490, IVA, 70],
    ['Crema corporal 400 ml', 6890, IVA, 45],
    ['Desodorante 150 ml', 5690, IVA, 80],
    ['Jabón de tocador 150 g', 1890, IVA, 310],
    ['Papel higiénico 12 rollos', 9890, IVA, 130],
    ['Pasta dental 100 ml', 3990, IVA, 165],
  ],
  Limpieza: [
    ['Bolsas para basura 20 piezas', 3790, IVA, 115],
    ['Cloro 1 L', 1890, IVA, 230],
    ['Detergente en polvo 1 kg', 4590, IVA, 145],
    ['Esponja multiusos 3 piezas', 2490, IVA, 0],
    ['Lavatrastes líquido 750 ml', 4290, IVA, 125],
    ['Limpiador multiusos 1 L', 2990, IVA, 155],
    ['Servilletas 500 piezas', 4890, IVA, 88],
    ['Suavizante de telas 850 ml', 2790, IVA, 135],
  ],
};

const CUSTOMERS = [
  ['Abarrotes La Esperanza', 'AES100101AB1'],
  ['Cafetería El Portal', 'CPO150320CD2'],
  ['Hotel Mirador', 'HMI080715EF3'],
  ['Minisúper Don Chuy', 'MDC190902GH4'],
  ['Restaurante Casa Olivo', 'RCO120428JK5'],
] as const;

const USERS = [
  { email: 'ana@orderflow.demo', name: 'Ana Ruiz', role: 'SELLER' },
  { email: 'luis@orderflow.demo', name: 'Luis Ortega', role: 'SELLER' },
  { email: 'admin@orderflow.demo', name: 'Administración', role: 'ADMIN' },
] as const;

/** EAN-13 con dígito verificador. El prefijo 200 está reservado para uso interno. */
function ean13(sequence: number): string {
  const digits = `200${String(sequence).padStart(9, '0')}`;
  const sum = [...digits].reduce((acc, digit, i) => acc + Number(digit) * (i % 2 === 0 ? 1 : 3), 0);
  return `${digits}${(10 - (sum % 10)) % 10}`;
}

const prisma = createPrisma(env.DATABASE_URL);
const images = createImageService(prisma, createImageStorage(env));

let admin: User | undefined;
for (const user of USERS) {
  const data = { ...user, passwordHash: await hashPassword(DEMO_PASSWORD) };
  const saved = await prisma.user.upsert({ where: { email: user.email }, create: data, update: data });
  if (saved.role === 'ADMIN') admin = saved;
}
for (const [name, taxId] of CUSTOMERS) {
  await prisma.customer.upsert({ where: { taxId }, create: { name, taxId }, update: { name } });
}
if (!admin) throw new Error('Falta la cuenta de administrador');

let sequence = 0;
for (const [categoryName, products] of Object.entries(CATALOG)) {
  const category = await prisma.category.upsert({
    where: { name: categoryName },
    create: { name: categoryName },
    update: {},
  });
  for (const [name, priceCents, taxRateBps, stock] of products) {
    sequence += 1;
    const sku = `OF-${String(sequence).padStart(4, '0')}`;
    const data = { sku, barcode: ean13(sequence), name, priceCents, taxRateBps, stock, active: true, categoryId: category.id };
    const product = await prisma.product.upsert({ where: { sku }, create: data, update: data });
    // Ilustraciones propias. Pasan por el mismo proceso que una foto subida desde la app.
    const picture = await readFile(new URL(`images/${sku}.webp`, import.meta.url));
    await images.setProductImage(admin, product.id, picture);
  }
}
await prisma.$disconnect();
console.log(`Listo: ${sequence} productos, ${CUSTOMERS.length} clientes. Contraseña de las cuentas demo: ${DEMO_PASSWORD}`);
