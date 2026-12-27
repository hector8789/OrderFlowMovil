import { useMutation, useQuery } from '@apollo/client/react';
import { useMemo } from 'react';
import { requestContext } from '@/apollo/sales-api';
import { OrdersToReviewQuery, ReviewOrderMutation, SalesReportQuery } from '@/graphql/operations';
import { useServices } from './app-provider';
import { useStore } from './store';

const REVIEW_PAGE = { first: 30 };
const REVIEW_REFRESH_MS = 30_000;

/**
 * Las pantallas de administración sí consultan la red directamente. Aprobar no
 * se guarda para después: compromete inventario compartido y exige ver el
 * estado actual.
 */
function useAuthenticatedRequest() {
  const { session, sync } = useServices();
  const current = useStore(session);
  const { online } = useStore(sync);
  const context = useMemo(() => (current ? requestContext(current) : {}), [current]);
  return { context, skip: !current || !online, online };
}

export function useOrdersToReview() {
  const { context, skip, online } = useAuthenticatedRequest();
  const query = useQuery(OrdersToReviewQuery, {
    context,
    skip,
    variables: REVIEW_PAGE,
    fetchPolicy: 'network-only',
    pollInterval: skip ? 0 : REVIEW_REFRESH_MS,
    notifyOnNetworkStatusChange: true,
  });
  return { ...query, online };
}

export function useReviewOrder() {
  const { context } = useAuthenticatedRequest();
  return useMutation(ReviewOrderMutation, { context });
}

export function useSalesReport(days: number) {
  const { context, skip, online } = useAuthenticatedRequest();
  const query = useQuery(SalesReportQuery, {
    context,
    skip,
    variables: { days },
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
  });
  return { ...query, online };
}
