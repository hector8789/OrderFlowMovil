import { DomainError } from '../domain/errors.ts';
import type { SalesReport, User } from '../domain/models.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { createReportRepository } from '../persistence/report-repository.ts';
import { requireAdmin } from './authorization.ts';

const DAY_MS = 24 * 60 * 60_000;
const MAX_DAYS = 366;
const TOP_PRODUCTS = 5;
const MAX_LOW_STOCK = 50;

export function createReportService(prisma: PrismaClient) {
  const reports = createReportRepository(prisma);
  return {
    async sales(user: User, days: number): Promise<SalesReport> {
      requireAdmin(user);
      if (days < 1 || days > MAX_DAYS) {
        throw new DomainError('BAD_USER_INPUT', `"days" debe estar entre 1 y ${MAX_DAYS}`);
      }
      const since = new Date(Date.now() - days * DAY_MS);
      const [approved, pending, topProducts, sellers, lowStockProducts] = await Promise.all([
        reports.totals('APPROVED', since),
        reports.totals('PENDING', since),
        reports.topProducts(since, TOP_PRODUCTS),
        reports.salesBySeller(since),
        reports.lowStock(MAX_LOW_STOCK),
      ]);
      return {
        approvedCount: approved.count,
        approvedTotalCents: approved.totalCents,
        pendingCount: pending.count,
        pendingTotalCents: pending.totalCents,
        topProducts,
        sellers,
        lowStockProducts,
      };
    },
  };
}

export type ReportService = ReturnType<typeof createReportService>;
