import { graphql } from './generated';

export const LoginMutation = graphql(`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user {
        id
        name
        email
        role
      }
    }
  }
`);

export const ProductFields = graphql(`
  fragment ProductFields on Product {
    id
    sku
    barcode
    name
    priceCents
    taxRateBps
    stock
    lowStockThreshold
    imageUrl
    category {
      id
      name
    }
  }
`);

export const OrderFields = graphql(`
  fragment OrderFields on Order {
    id
    number
    status
    totalCents
    placedAt
    createdAt
    customer {
      id
      name
    }
    items {
      id
      quantity
      product {
        id
        name
        stock
      }
    }
  }
`);

export const ProductsQuery = graphql(`
  query Products($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      nodes {
        ...ProductFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const CustomersQuery = graphql(`
  query Customers {
    customers {
      id
      name
      taxId
    }
  }
`);

export const OrdersQuery = graphql(`
  query Orders($first: Int!) {
    orders(first: $first) {
      nodes {
        ...OrderFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const CreateOrderMutation = graphql(`
  mutation CreateOrder($input: CreateOrderInput!) {
    createOrder(input: $input) {
      __typename
      ... on OrderPlaced {
        order {
          ...OrderFields
        }
      }
      ... on OrderConflict {
        issues {
          reason
          product {
            ...ProductFields
          }
        }
      }
    }
  }
`);

export const RecordStockMovementMutation = graphql(`
  mutation RecordStockMovement($input: RecordStockMovementInput!) {
    recordStockMovement(input: $input) {
      __typename
      ... on StockMovementRecorded {
        product {
          ...ProductFields
        }
      }
      ... on StockMovementConflict {
        reason
        product {
          ...ProductFields
        }
      }
    }
  }
`);

export const RegisterPushDeviceMutation = graphql(`
  mutation RegisterPushDevice($token: String!) {
    registerPushDevice(token: $token)
  }
`);

export const UnregisterPushDeviceMutation = graphql(`
  mutation UnregisterPushDevice($token: String!) {
    unregisterPushDevice(token: $token)
  }
`);

// Sin existencias a propósito: esta consulta no pasa por SyncCoordinator y podría
// pisar en la caché un stock más reciente.
export const OrdersToReviewQuery = graphql(`
  query OrdersToReview($first: Int!) {
    ordersToReview(first: $first) {
      nodes {
        id
        number
        status
        totalCents
        placedAt
        customer {
          id
          name
        }
        seller {
          id
          name
        }
        items {
          id
          quantity
          product {
            id
            name
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const ReviewOrderMutation = graphql(`
  mutation ReviewOrder($id: ID!, $decision: ReviewDecision!) {
    reviewOrder(id: $id, decision: $decision) {
      id
      status
    }
  }
`);

export const SalesReportQuery = graphql(`
  query SalesReport($days: Int!) {
    salesReport(days: $days) {
      approvedCount
      approvedTotalCents
      pendingCount
      pendingTotalCents
      topProducts {
        quantity
        subtotalCents
        product {
          id
          name
        }
      }
      sellers {
        orderCount
        totalCents
        seller {
          id
          name
        }
      }
      lowStockProducts {
        id
        name
        stock
      }
    }
  }
`);
