/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  mutation Login($email: String!, $password: String!) {\n    login(email: $email, password: $password) {\n      token\n      user {\n        id\n        name\n        email\n        role\n      }\n    }\n  }\n": typeof types.LoginDocument,
    "\n  fragment ProductFields on Product {\n    id\n    sku\n    barcode\n    name\n    priceCents\n    taxRateBps\n    stock\n    lowStockThreshold\n    imageUrl\n    category {\n      id\n      name\n    }\n  }\n": typeof types.ProductFieldsFragmentDoc,
    "\n  fragment OrderFields on Order {\n    id\n    number\n    status\n    totalCents\n    placedAt\n    createdAt\n    customer {\n      id\n      name\n    }\n    items {\n      id\n      quantity\n      product {\n        id\n        name\n        stock\n      }\n    }\n  }\n": typeof types.OrderFieldsFragmentDoc,
    "\n  query Products($first: Int!, $after: String) {\n    products(first: $first, after: $after) {\n      nodes {\n        ...ProductFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.ProductsDocument,
    "\n  query Customers {\n    customers {\n      id\n      name\n      taxId\n    }\n  }\n": typeof types.CustomersDocument,
    "\n  query Orders($first: Int!) {\n    orders(first: $first) {\n      nodes {\n        ...OrderFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.OrdersDocument,
    "\n  mutation CreateOrder($input: CreateOrderInput!) {\n    createOrder(input: $input) {\n      __typename\n      ... on OrderPlaced {\n        order {\n          ...OrderFields\n        }\n      }\n      ... on OrderConflict {\n        issues {\n          reason\n          product {\n            ...ProductFields\n          }\n        }\n      }\n    }\n  }\n": typeof types.CreateOrderDocument,
    "\n  mutation RecordStockMovement($input: RecordStockMovementInput!) {\n    recordStockMovement(input: $input) {\n      __typename\n      ... on StockMovementRecorded {\n        product {\n          ...ProductFields\n        }\n      }\n      ... on StockMovementConflict {\n        reason\n        product {\n          ...ProductFields\n        }\n      }\n    }\n  }\n": typeof types.RecordStockMovementDocument,
    "\n  mutation RegisterPushDevice($token: String!) {\n    registerPushDevice(token: $token)\n  }\n": typeof types.RegisterPushDeviceDocument,
    "\n  mutation UnregisterPushDevice($token: String!) {\n    unregisterPushDevice(token: $token)\n  }\n": typeof types.UnregisterPushDeviceDocument,
    "\n  query OrdersToReview($first: Int!) {\n    ordersToReview(first: $first) {\n      nodes {\n        id\n        number\n        status\n        totalCents\n        placedAt\n        customer {\n          id\n          name\n        }\n        seller {\n          id\n          name\n        }\n        items {\n          id\n          quantity\n          product {\n            id\n            name\n          }\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.OrdersToReviewDocument,
    "\n  mutation ReviewOrder($id: ID!, $decision: ReviewDecision!) {\n    reviewOrder(id: $id, decision: $decision) {\n      id\n      status\n    }\n  }\n": typeof types.ReviewOrderDocument,
    "\n  query SalesReport($days: Int!) {\n    salesReport(days: $days) {\n      approvedCount\n      approvedTotalCents\n      pendingCount\n      pendingTotalCents\n      topProducts {\n        quantity\n        subtotalCents\n        product {\n          id\n          name\n        }\n      }\n      sellers {\n        orderCount\n        totalCents\n        seller {\n          id\n          name\n        }\n      }\n      lowStockProducts {\n        id\n        name\n        stock\n      }\n    }\n  }\n": typeof types.SalesReportDocument,
};
const documents: Documents = {
    "\n  mutation Login($email: String!, $password: String!) {\n    login(email: $email, password: $password) {\n      token\n      user {\n        id\n        name\n        email\n        role\n      }\n    }\n  }\n": types.LoginDocument,
    "\n  fragment ProductFields on Product {\n    id\n    sku\n    barcode\n    name\n    priceCents\n    taxRateBps\n    stock\n    lowStockThreshold\n    imageUrl\n    category {\n      id\n      name\n    }\n  }\n": types.ProductFieldsFragmentDoc,
    "\n  fragment OrderFields on Order {\n    id\n    number\n    status\n    totalCents\n    placedAt\n    createdAt\n    customer {\n      id\n      name\n    }\n    items {\n      id\n      quantity\n      product {\n        id\n        name\n        stock\n      }\n    }\n  }\n": types.OrderFieldsFragmentDoc,
    "\n  query Products($first: Int!, $after: String) {\n    products(first: $first, after: $after) {\n      nodes {\n        ...ProductFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.ProductsDocument,
    "\n  query Customers {\n    customers {\n      id\n      name\n      taxId\n    }\n  }\n": types.CustomersDocument,
    "\n  query Orders($first: Int!) {\n    orders(first: $first) {\n      nodes {\n        ...OrderFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.OrdersDocument,
    "\n  mutation CreateOrder($input: CreateOrderInput!) {\n    createOrder(input: $input) {\n      __typename\n      ... on OrderPlaced {\n        order {\n          ...OrderFields\n        }\n      }\n      ... on OrderConflict {\n        issues {\n          reason\n          product {\n            ...ProductFields\n          }\n        }\n      }\n    }\n  }\n": types.CreateOrderDocument,
    "\n  mutation RecordStockMovement($input: RecordStockMovementInput!) {\n    recordStockMovement(input: $input) {\n      __typename\n      ... on StockMovementRecorded {\n        product {\n          ...ProductFields\n        }\n      }\n      ... on StockMovementConflict {\n        reason\n        product {\n          ...ProductFields\n        }\n      }\n    }\n  }\n": types.RecordStockMovementDocument,
    "\n  mutation RegisterPushDevice($token: String!) {\n    registerPushDevice(token: $token)\n  }\n": types.RegisterPushDeviceDocument,
    "\n  mutation UnregisterPushDevice($token: String!) {\n    unregisterPushDevice(token: $token)\n  }\n": types.UnregisterPushDeviceDocument,
    "\n  query OrdersToReview($first: Int!) {\n    ordersToReview(first: $first) {\n      nodes {\n        id\n        number\n        status\n        totalCents\n        placedAt\n        customer {\n          id\n          name\n        }\n        seller {\n          id\n          name\n        }\n        items {\n          id\n          quantity\n          product {\n            id\n            name\n          }\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.OrdersToReviewDocument,
    "\n  mutation ReviewOrder($id: ID!, $decision: ReviewDecision!) {\n    reviewOrder(id: $id, decision: $decision) {\n      id\n      status\n    }\n  }\n": types.ReviewOrderDocument,
    "\n  query SalesReport($days: Int!) {\n    salesReport(days: $days) {\n      approvedCount\n      approvedTotalCents\n      pendingCount\n      pendingTotalCents\n      topProducts {\n        quantity\n        subtotalCents\n        product {\n          id\n          name\n        }\n      }\n      sellers {\n        orderCount\n        totalCents\n        seller {\n          id\n          name\n        }\n      }\n      lowStockProducts {\n        id\n        name\n        stock\n      }\n    }\n  }\n": types.SalesReportDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Login($email: String!, $password: String!) {\n    login(email: $email, password: $password) {\n      token\n      user {\n        id\n        name\n        email\n        role\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation Login($email: String!, $password: String!) {\n    login(email: $email, password: $password) {\n      token\n      user {\n        id\n        name\n        email\n        role\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ProductFields on Product {\n    id\n    sku\n    barcode\n    name\n    priceCents\n    taxRateBps\n    stock\n    lowStockThreshold\n    imageUrl\n    category {\n      id\n      name\n    }\n  }\n"): (typeof documents)["\n  fragment ProductFields on Product {\n    id\n    sku\n    barcode\n    name\n    priceCents\n    taxRateBps\n    stock\n    lowStockThreshold\n    imageUrl\n    category {\n      id\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment OrderFields on Order {\n    id\n    number\n    status\n    totalCents\n    placedAt\n    createdAt\n    customer {\n      id\n      name\n    }\n    items {\n      id\n      quantity\n      product {\n        id\n        name\n        stock\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment OrderFields on Order {\n    id\n    number\n    status\n    totalCents\n    placedAt\n    createdAt\n    customer {\n      id\n      name\n    }\n    items {\n      id\n      quantity\n      product {\n        id\n        name\n        stock\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Products($first: Int!, $after: String) {\n    products(first: $first, after: $after) {\n      nodes {\n        ...ProductFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query Products($first: Int!, $after: String) {\n    products(first: $first, after: $after) {\n      nodes {\n        ...ProductFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Customers {\n    customers {\n      id\n      name\n      taxId\n    }\n  }\n"): (typeof documents)["\n  query Customers {\n    customers {\n      id\n      name\n      taxId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Orders($first: Int!) {\n    orders(first: $first) {\n      nodes {\n        ...OrderFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query Orders($first: Int!) {\n    orders(first: $first) {\n      nodes {\n        ...OrderFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateOrder($input: CreateOrderInput!) {\n    createOrder(input: $input) {\n      __typename\n      ... on OrderPlaced {\n        order {\n          ...OrderFields\n        }\n      }\n      ... on OrderConflict {\n        issues {\n          reason\n          product {\n            ...ProductFields\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateOrder($input: CreateOrderInput!) {\n    createOrder(input: $input) {\n      __typename\n      ... on OrderPlaced {\n        order {\n          ...OrderFields\n        }\n      }\n      ... on OrderConflict {\n        issues {\n          reason\n          product {\n            ...ProductFields\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RecordStockMovement($input: RecordStockMovementInput!) {\n    recordStockMovement(input: $input) {\n      __typename\n      ... on StockMovementRecorded {\n        product {\n          ...ProductFields\n        }\n      }\n      ... on StockMovementConflict {\n        reason\n        product {\n          ...ProductFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation RecordStockMovement($input: RecordStockMovementInput!) {\n    recordStockMovement(input: $input) {\n      __typename\n      ... on StockMovementRecorded {\n        product {\n          ...ProductFields\n        }\n      }\n      ... on StockMovementConflict {\n        reason\n        product {\n          ...ProductFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RegisterPushDevice($token: String!) {\n    registerPushDevice(token: $token)\n  }\n"): (typeof documents)["\n  mutation RegisterPushDevice($token: String!) {\n    registerPushDevice(token: $token)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnregisterPushDevice($token: String!) {\n    unregisterPushDevice(token: $token)\n  }\n"): (typeof documents)["\n  mutation UnregisterPushDevice($token: String!) {\n    unregisterPushDevice(token: $token)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query OrdersToReview($first: Int!) {\n    ordersToReview(first: $first) {\n      nodes {\n        id\n        number\n        status\n        totalCents\n        placedAt\n        customer {\n          id\n          name\n        }\n        seller {\n          id\n          name\n        }\n        items {\n          id\n          quantity\n          product {\n            id\n            name\n          }\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query OrdersToReview($first: Int!) {\n    ordersToReview(first: $first) {\n      nodes {\n        id\n        number\n        status\n        totalCents\n        placedAt\n        customer {\n          id\n          name\n        }\n        seller {\n          id\n          name\n        }\n        items {\n          id\n          quantity\n          product {\n            id\n            name\n          }\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReviewOrder($id: ID!, $decision: ReviewDecision!) {\n    reviewOrder(id: $id, decision: $decision) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ReviewOrder($id: ID!, $decision: ReviewDecision!) {\n    reviewOrder(id: $id, decision: $decision) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SalesReport($days: Int!) {\n    salesReport(days: $days) {\n      approvedCount\n      approvedTotalCents\n      pendingCount\n      pendingTotalCents\n      topProducts {\n        quantity\n        subtotalCents\n        product {\n          id\n          name\n        }\n      }\n      sellers {\n        orderCount\n        totalCents\n        seller {\n          id\n          name\n        }\n      }\n      lowStockProducts {\n        id\n        name\n        stock\n      }\n    }\n  }\n"): (typeof documents)["\n  query SalesReport($days: Int!) {\n    salesReport(days: $days) {\n      approvedCount\n      approvedTotalCents\n      pendingCount\n      pendingTotalCents\n      topProducts {\n        quantity\n        subtotalCents\n        product {\n          id\n          name\n        }\n      }\n      sellers {\n        orderCount\n        totalCents\n        seller {\n          id\n          name\n        }\n      }\n      lowStockProducts {\n        id\n        name\n        stock\n      }\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;