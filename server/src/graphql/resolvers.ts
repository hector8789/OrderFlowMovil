import { requireUser } from './context.ts';
import { DateTimeScalar } from './date-time.ts';
import type { Resolvers } from './types.generated.ts';

export const resolvers: Resolvers = {
  DateTime: DateTimeScalar,

  Query: {
    me: (_parent, _args, context) => requireUser(context),
    products: (_parent, args, context) => {
      requireUser(context);
      return context.services.catalog.products(args);
    },
    customers: (_parent, _args, context) => {
      requireUser(context);
      return context.services.catalog.customers();
    },
    orders: (_parent, args, context) => context.services.orders.list(requireUser(context), args),
    ordersToReview: (_parent, args, context) => context.services.orders.listToReview(requireUser(context), args),
    salesReport: (_parent, { days }, context) => context.services.reports.sales(requireUser(context), days),
  },

  Product: {
    imageUrl: ({ imageKey }, _args, { services }) => (imageKey ? services.images.urlFor(imageKey) : null),
  },

  Mutation: {
    login: (_parent, { email, password }, { services }) => services.auth.login(email, password),
    createOrder: async (_parent, { input }, context) => {
      const result = await context.services.orders.place(requireUser(context), input);
      return result.kind === 'placed'
        ? { __typename: 'OrderPlaced', order: result.order }
        : { __typename: 'OrderConflict', issues: result.issues };
    },
    recordStockMovement: async (_parent, { input }, context) => {
      const result = await context.services.inventory.record(requireUser(context), input);
      return result.kind === 'recorded'
        ? { __typename: 'StockMovementRecorded', product: result.product }
        : { __typename: 'StockMovementConflict', reason: result.reason, product: result.product };
    },
    reviewOrder: (_parent, { id, decision }, context) =>
      context.services.orders.review(requireUser(context), id, decision),
    registerPushDevice: async (_parent, { token }, context) => {
      await context.services.devices.register(requireUser(context), token);
      return true;
    },
    unregisterPushDevice: async (_parent, { token }, context) => {
      await context.services.devices.unregister(requireUser(context), token);
      return true;
    },
  },
};
