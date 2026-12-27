import { CombinedGraphQLErrors, ServerError, type ApolloClient } from '@apollo/client';
import type { Operation } from '@/domain/operation';
import type { OrderDraft } from '@/domain/order-draft';
import type { MovementDraft } from '@/domain/stock-movement';
import type { ProductsQuery as ProductsQueryResult, ProductsQueryVariables } from '@/graphql/generated/graphql';
import {
  CreateOrderMutation,
  CustomersQuery,
  LoginMutation,
  OrdersQuery,
  ProductsQuery,
  RecordStockMovementMutation,
  RegisterPushDeviceMutation,
  UnregisterPushDeviceMutation,
} from '@/graphql/operations';
import type { Session } from '@/session/session';
import type { DrainResult, SendOutcome } from '@/sync/sync-engine';

export const CATALOG_PAGE = { first: 100 };
export const ORDERS_PAGE = { first: 50 };

type FailedOutcome = Exclude<SendOutcome, { kind: 'accepted' | 'conflict' | 'aborted' }>;

/** Decide si un error merece reintento, intervención del vendedor o iniciar sesión. */
export function classifyError(error: unknown): FailedOutcome {
  if (CombinedGraphQLErrors.is(error)) {
    const [first] = error.errors;
    const message = first?.message ?? 'Error del servidor';
    switch (first?.extensions?.code) {
      case 'UNAUTHENTICATED':
        return { kind: 'unauthenticated' };
      case 'FORBIDDEN':
      case 'BAD_USER_INPUT':
      case 'IDEMPOTENCY_MISMATCH':
      case 'INVALID_STATE':
      case 'GRAPHQL_VALIDATION_FAILED':
        return { kind: 'rejected', message };
      default:
        return { kind: 'serverError', message };
    }
  }
  if (ServerError.is(error)) {
    if (error.statusCode === 400) return { kind: 'rejected', message: 'El servidor no entendió la solicitud' };
    if (error.statusCode >= 500) return { kind: 'serverError', message: `El servidor respondió ${error.statusCode}` };
  }
  // Sin red, tiempo agotado, o un portal Wi-Fi que contesta con otra cosa.
  return { kind: 'unreachable', message: 'No se pudo contactar al servidor' };
}

export const requestContext = (session: Session, signal?: AbortSignal) => ({
  // El token viaja explícito en cada petición: un envío en curso no puede
  // terminar usando la sesión de quien entró después.
  headers: { authorization: `Bearer ${session.token}` },
  fetchOptions: { signal },
});

type RequestContext = ReturnType<typeof requestContext>;

const EMPTY_RESPONSE: SendOutcome = { kind: 'serverError', message: 'El servidor respondió vacío' };

interface RequestOptions {
  context: RequestContext;
  fetchPolicy: 'no-cache';
}

export function createSalesApi(client: ApolloClient) {
  /** Recorre todas las páginas y las devuelve como una sola. */
  async function fetchWholeCatalog(options: RequestOptions): Promise<ProductsQueryResult> {
    const nodes: ProductsQueryResult['products']['nodes'] = [];
    let after: string | null = null;
    for (;;) {
      const variables: ProductsQueryVariables = { ...CATALOG_PAGE, after };
      const { data } = await client.query({ ...options, query: ProductsQuery, variables });
      if (!data) throw new Error('El servidor devolvió un catálogo vacío');
      nodes.push(...data.products.nodes);
      const { hasNextPage, endCursor } = data.products.pageInfo;
      if (!hasNextPage || !endCursor) return { ...data, products: { ...data.products, nodes } };
      after = endCursor;
    }
  }

  async function sendOrder(draft: OrderDraft, context: RequestContext): Promise<SendOutcome> {
    const { data } = await client.mutate({
      mutation: CreateOrderMutation,
      context,
      variables: {
        input: {
          id: draft.id,
          customerId: draft.customerId,
          placedAt: draft.placedAt,
          items: draft.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            expectedUnitPriceCents: item.unitPriceCents,
            expectedTaxRateBps: item.taxRateBps,
          })),
        },
      },
      // Aparece en la lista de enviados aunque la red se caiga antes de refrescarla.
      update(cache, { data: result }) {
        if (result?.createOrder.__typename !== 'OrderPlaced') return;
        const { order } = result.createOrder;
        cache.updateQuery({ query: OrdersQuery, variables: ORDERS_PAGE }, (current) =>
          current && {
            ...current,
            orders: {
              ...current.orders,
              nodes: [order, ...current.orders.nodes.filter(({ id }) => id !== order.id)],
            },
          },
        );
      },
    });
    if (!data) return EMPTY_RESPONSE;
    if (data.createOrder.__typename === 'OrderPlaced') return { kind: 'accepted' };
    return {
      kind: 'conflict',
      conflict: data.createOrder.issues.map(({ reason, product }) => ({
        productId: product.id,
        reason,
        availableQuantity: reason === 'PRODUCT_UNAVAILABLE' ? 0 : product.stock,
        unitPriceCents: product.priceCents,
        taxRateBps: product.taxRateBps,
      })),
    };
  }

  async function sendMovement(draft: MovementDraft, context: RequestContext): Promise<SendOutcome> {
    const { id, productId, kind, quantity, expectedStock, recordedAt } = draft;
    const { data } = await client.mutate({
      mutation: RecordStockMovementMutation,
      context,
      variables: { input: { id, productId, kind, quantity, expectedStock, recordedAt } },
    });
    if (!data) return EMPTY_RESPONSE;
    const result = data.recordStockMovement;
    if (result.__typename === 'StockMovementRecorded') return { kind: 'accepted' };
    return { kind: 'conflict', conflict: { reason: result.reason, currentStock: result.product.stock } };
  }

  return {
    async login(email: string, password: string): Promise<Session> {
      const { data } = await client.mutate({
        mutation: LoginMutation,
        variables: { email, password },
        fetchPolicy: 'no-cache',
      });
      if (!data) throw new Error('Respuesta de inicio de sesión vacía');
      return data.login;
    },

    async registerPushDevice(session: Session, token: string, signal: AbortSignal): Promise<void> {
      await client.mutate({
        mutation: RegisterPushDeviceMutation,
        context: requestContext(session, signal),
        variables: { token },
        fetchPolicy: 'no-cache',
      });
    },

    async unregisterPushDevice(session: Session, token: string): Promise<void> {
      await client.mutate({
        mutation: UnregisterPushDeviceMutation,
        context: requestContext(session),
        variables: { token },
        fetchPolicy: 'no-cache',
      });
    },

    /** Envía una operación de la cola y traduce la respuesta a lo que la cola debe hacer. */
    async send(session: Session, operation: Operation, signal: AbortSignal): Promise<SendOutcome> {
      const context = requestContext(session, signal);
      try {
        return operation.kind === 'createOrder'
          ? await sendOrder(operation.payload, context)
          : await sendMovement(operation.payload, context);
      } catch (error) {
        return signal.aborted ? { kind: 'aborted' } : classifyError(error);
      }
    },

    /**
     * Descarga todo lo que la app necesita para trabajar sin red. Escribe al final
     * y de una vez: si la conexión se cae a medias, queda el catálogo anterior completo.
     */
    async refresh(session: Session, signal: AbortSignal): Promise<DrainResult> {
      const options: RequestOptions = { context: requestContext(session, signal), fetchPolicy: 'no-cache' };
      try {
        const catalog = await fetchWholeCatalog(options);
        const [customers, orders] = await Promise.all([
          client.query({ ...options, query: CustomersQuery }),
          client.query({ ...options, query: OrdersQuery, variables: ORDERS_PAGE }),
        ]);
        if (!customers.data || !orders.data) throw new Error('Respuesta incompleta');
        if (signal.aborted) return 'aborted';

        client.writeQuery({ query: ProductsQuery, variables: CATALOG_PAGE, data: catalog });
        client.writeQuery({ query: CustomersQuery, data: customers.data });
        client.writeQuery({ query: OrdersQuery, variables: ORDERS_PAGE, data: orders.data });
        client.cache.gc();
        return 'done';
      } catch (error) {
        if (signal.aborted) return 'aborted';
        return classifyError(error).kind === 'unauthenticated' ? 'unauthenticated' : 'retryLater';
      }
    },
  };
}

export type SalesApi = ReturnType<typeof createSalesApi>;
