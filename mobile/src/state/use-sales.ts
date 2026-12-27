import { useQuery } from '@apollo/client/react';
import { useMemo } from 'react';
import { CATALOG_PAGE, ORDERS_PAGE } from '@/apollo/sales-api';
import { availableStock, reservedQuantities } from '@/domain/availability';
import type { DraftItem } from '@/domain/order-draft';
import { CustomersQuery, OrdersQuery, ProductsQuery } from '@/graphql/operations';
import type { ProductFieldsFragment } from '@/graphql/generated/graphql';
import { useServices } from './app-provider';
import { useStore } from './store';

// La red la maneja SyncCoordinator; las pantallas solo leen la caché, haya señal o no.
const fromCache = { fetchPolicy: 'cache-only' } as const;

export interface CatalogProduct extends ProductFieldsFragment {
  /** Existencia menos lo comprometido en pedidos sin enviar. */
  available: number;
}

/** `undefined` mientras el catálogo no se haya descargado nunca. */
export function useCatalog(): CatalogProduct[] | undefined {
  const entries = useStore(useServices().outbox);
  const { data } = useQuery(ProductsQuery, { ...fromCache, variables: CATALOG_PAGE });
  return useMemo(() => {
    const reserved = reservedQuantities(entries.filter((e) => e.status === 'pending').map((e) => e.draft));
    return data?.products.nodes.map((product) => ({ ...product, available: availableStock(product, reserved) }));
  }, [data, entries]);
}

export const useCustomers = () => useQuery(CustomersQuery, fromCache).data?.customers ?? [];

export const useSentOrders = () =>
  useQuery(OrdersQuery, { ...fromCache, variables: ORDERS_PAGE }).data?.orders.nodes ?? [];

export interface CartLine extends DraftItem {
  available: number;
}

export function useCartLines(): CartLine[] {
  const { quantities } = useStore(useServices().cart);
  const catalog = useCatalog();
  return useMemo(
    () =>
      (catalog ?? []).flatMap((product) => {
        const quantity = quantities[product.id];
        if (!quantity) return [];
        return [
          {
            productId: product.id,
            name: product.name,
            quantity,
            unitPriceCents: product.priceCents,
            taxRateBps: product.taxRateBps,
            available: product.available,
          },
        ];
      }),
    [catalog, quantities],
  );
}
