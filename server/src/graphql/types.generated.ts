import type { GraphQLResolveInfo, GraphQLScalarType, GraphQLScalarTypeConfig } from 'graphql';
import type { User as UserModel, Product as ProductModel, Order as OrderModel } from '../domain/models.ts';
import type { GraphQLContext } from './context.ts';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  DateTime: { input: Date; output: Date; }
};

export type AuthPayload = {
  __typename?: 'AuthPayload';
  token: Scalars['String']['output'];
  user: User;
};

export type Category = {
  __typename?: 'Category';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type CreateOrderInput = {
  customerId: Scalars['ID']['input'];
  /** UUID generado en el dispositivo. Es la clave de idempotencia. */
  id: Scalars['ID']['input'];
  items: Array<CreateOrderItemInput>;
  placedAt: Scalars['DateTime']['input'];
};

export type CreateOrderItemInput = {
  expectedTaxRateBps: Scalars['Int']['input'];
  /** Precio que vio el vendedor. Si cambió, el servidor responde con un conflicto. */
  expectedUnitPriceCents: Scalars['Int']['input'];
  productId: Scalars['ID']['input'];
  quantity: Scalars['Int']['input'];
};

export type CreateOrderResult = OrderConflict | OrderPlaced;

export type Customer = {
  __typename?: 'Customer';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  taxId: Scalars['String']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  /**
   * Crea un pedido y aparta su inventario en una sola transacción.
   * Es idempotente por `input.id`: reenviar el mismo pedido devuelve el original
   * sin volver a descontar existencias.
   */
  createOrder: CreateOrderResult;
  login: AuthPayload;
  /** Registra una entrada, una merma o un conteo físico. Idempotente por `input.id`. */
  recordStockMovement: RecordStockMovementResult;
  /** Asocia el token push de este teléfono con la sesión actual. */
  registerPushDevice: Scalars['Boolean']['output'];
  /**
   * Aprueba o rechaza un pedido pendiente y avisa al vendedor. Rechazar devuelve
   * las piezas al inventario. Solo para administradores.
   */
  reviewOrder: Order;
  /** Deja de enviar avisos a este teléfono. Se llama al cerrar sesión. */
  unregisterPushDevice: Scalars['Boolean']['output'];
};


export type MutationCreateOrderArgs = {
  input: CreateOrderInput;
};


export type MutationLoginArgs = {
  email: Scalars['String']['input'];
  password: Scalars['String']['input'];
};


export type MutationRecordStockMovementArgs = {
  input: RecordStockMovementInput;
};


export type MutationRegisterPushDeviceArgs = {
  token: Scalars['String']['input'];
};


export type MutationReviewOrderArgs = {
  decision: ReviewDecision;
  id: Scalars['ID']['input'];
};


export type MutationUnregisterPushDeviceArgs = {
  token: Scalars['String']['input'];
};

export type Order = {
  __typename?: 'Order';
  /** Cuándo lo recibió el servidor. */
  createdAt: Scalars['DateTime']['output'];
  customer: Customer;
  id: Scalars['ID']['output'];
  items: Array<OrderItem>;
  /** Folio legible, asignado por el servidor. */
  number: Scalars['Int']['output'];
  /** Cuándo lo capturó el vendedor, quizá sin conexión. */
  placedAt: Scalars['DateTime']['output'];
  seller: User;
  status: OrderStatus;
  subtotalCents: Scalars['Int']['output'];
  taxCents: Scalars['Int']['output'];
  totalCents: Scalars['Int']['output'];
};

/** No se creó nada: el vendedor debe decidir qué hacer con cada partida. */
export type OrderConflict = {
  __typename?: 'OrderConflict';
  issues: Array<OrderIssue>;
};

export type OrderConnection = {
  __typename?: 'OrderConnection';
  nodes: Array<Order>;
  pageInfo: PageInfo;
};

export type OrderIssue = {
  __typename?: 'OrderIssue';
  /** Estado actual del producto, con su existencia y precio vigentes. */
  product: Product;
  reason: OrderIssueReason;
  requestedQuantity: Scalars['Int']['output'];
};

export type OrderIssueReason =
  | 'INSUFFICIENT_STOCK'
  | 'PRICE_CHANGED'
  | 'PRODUCT_UNAVAILABLE';

export type OrderItem = {
  __typename?: 'OrderItem';
  id: Scalars['ID']['output'];
  product: Product;
  quantity: Scalars['Int']['output'];
  taxRateBps: Scalars['Int']['output'];
  unitPriceCents: Scalars['Int']['output'];
};

export type OrderPlaced = {
  __typename?: 'OrderPlaced';
  order: Order;
};

export type OrderStatus =
  | 'APPROVED'
  | 'PENDING'
  | 'REJECTED';

export type PageInfo = {
  __typename?: 'PageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type Product = {
  __typename?: 'Product';
  barcode: Scalars['String']['output'];
  category: Category;
  id: Scalars['ID']['output'];
  /**
   * Foto en WebP de hasta 800 px. Puede ser una ruta relativa a este servidor.
   * Se sube con `POST /products/:id/image`.
   */
  imageUrl?: Maybe<Scalars['String']['output']>;
  /** Existencia desde la cual se considera que queda poco. */
  lowStockThreshold: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Precio unitario sin impuestos, en centavos. */
  priceCents: Scalars['Int']['output'];
  sku: Scalars['String']['output'];
  stock: Scalars['Int']['output'];
  /** Impuesto en puntos base: 1600 = 16%. */
  taxRateBps: Scalars['Int']['output'];
};

export type ProductConnection = {
  __typename?: 'ProductConnection';
  nodes: Array<Product>;
  pageInfo: PageInfo;
};

export type ProductSales = {
  __typename?: 'ProductSales';
  product: Product;
  quantity: Scalars['Int']['output'];
  /** Sin impuestos. */
  subtotalCents: Scalars['Float']['output'];
};

export type Query = {
  __typename?: 'Query';
  customers: Array<Customer>;
  me: User;
  /** Un vendedor ve sus pedidos; un administrador ve todos. */
  orders: OrderConnection;
  /** Pedidos por aprobar, del más antiguo al más reciente. Solo para administradores. */
  ordersToReview: OrderConnection;
  /** Catálogo activo, ordenado por nombre. */
  products: ProductConnection;
  /** Resumen de los últimos `days` días (1 a 366). Solo para administradores. */
  salesReport: SalesReport;
};


export type QueryOrdersArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};


export type QueryOrdersToReviewArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};


export type QueryProductsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: Scalars['Int']['input'];
};


export type QuerySalesReportArgs = {
  days?: Scalars['Int']['input'];
};

export type RecordStockMovementInput = {
  /** Obligatorio en COUNT: existencia que veía quien contó. Si ya no es esa, hay conflicto. */
  expectedStock?: InputMaybe<Scalars['Int']['input']>;
  /** UUID generado en el dispositivo. Es la clave de idempotencia. */
  id: Scalars['ID']['input'];
  kind: StockMovementKind;
  productId: Scalars['ID']['input'];
  quantity: Scalars['Int']['input'];
  recordedAt: Scalars['DateTime']['input'];
};

export type RecordStockMovementResult = StockMovementConflict | StockMovementRecorded;

export type ReviewDecision =
  | 'APPROVE'
  | 'REJECT';

export type Role =
  | 'ADMIN'
  | 'SELLER';

/**
 * Las ventas cuentan solo pedidos aprobados, por la fecha en que llegaron al servidor.
 * Los importes acumulados son Float porque pueden pasar el máximo de Int; siguen siendo centavos enteros.
 */
export type SalesReport = {
  __typename?: 'SalesReport';
  approvedCount: Scalars['Int']['output'];
  approvedTotalCents: Scalars['Float']['output'];
  /** Existencia actual, sin importar el periodo. Máximo 50, primero los que menos tienen. */
  lowStockProducts: Array<Product>;
  pendingCount: Scalars['Int']['output'];
  pendingTotalCents: Scalars['Float']['output'];
  /** Ventas por vendedor, de mayor a menor. */
  sellers: Array<SellerSales>;
  /** Los 5 productos con más piezas vendidas. */
  topProducts: Array<ProductSales>;
};

export type SellerSales = {
  __typename?: 'SellerSales';
  orderCount: Scalars['Int']['output'];
  seller: User;
  totalCents: Scalars['Float']['output'];
};

/** No se modificó nada: el vendedor debe decidir. */
export type StockMovementConflict = {
  __typename?: 'StockMovementConflict';
  product: Product;
  reason: StockMovementConflictReason;
};

export type StockMovementConflictReason =
  /** La merma es mayor que la existencia. */
  | 'INSUFFICIENT_STOCK'
  /** La existencia cambió desde que se hizo el conteo. */
  | 'STOCK_CHANGED';

export type StockMovementKind =
  /** Conteo físico: la existencia pasa a ser `quantity`. */
  | 'COUNT'
  /** Merma, daño o robo: resta `quantity`. */
  | 'LOSS'
  /** Llegó mercancía: suma `quantity`. */
  | 'RECEIPT';

export type StockMovementRecorded = {
  __typename?: 'StockMovementRecorded';
  product: Product;
};

export type User = {
  __typename?: 'User';
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  role: Role;
};



export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;



/** Mapping of union types */
export type ResolversUnionTypes<_RefType extends Record<string, unknown>> = {
  CreateOrderResult:
    | ( Omit<OrderConflict, 'issues'> & { issues: Array<_RefType['OrderIssue']> } )
    | ( Omit<OrderPlaced, 'order'> & { order: _RefType['Order'] } )
  ;
  RecordStockMovementResult:
    | ( Omit<StockMovementConflict, 'product'> & { product: _RefType['Product'] } )
    | ( Omit<StockMovementRecorded, 'product'> & { product: _RefType['Product'] } )
  ;
};


/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  AuthPayload: ResolverTypeWrapper<Omit<AuthPayload, 'user'> & { user: ResolversTypes['User'] }>;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  Category: ResolverTypeWrapper<Category>;
  CreateOrderInput: CreateOrderInput;
  CreateOrderItemInput: CreateOrderItemInput;
  CreateOrderResult: ResolverTypeWrapper<ResolversUnionTypes<ResolversTypes>['CreateOrderResult']>;
  Customer: ResolverTypeWrapper<Customer>;
  DateTime: ResolverTypeWrapper<Scalars['DateTime']['output']>;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  Order: ResolverTypeWrapper<OrderModel>;
  OrderConflict: ResolverTypeWrapper<Omit<OrderConflict, 'issues'> & { issues: Array<ResolversTypes['OrderIssue']> }>;
  OrderConnection: ResolverTypeWrapper<Omit<OrderConnection, 'nodes'> & { nodes: Array<ResolversTypes['Order']> }>;
  OrderIssue: ResolverTypeWrapper<Omit<OrderIssue, 'product'> & { product: ResolversTypes['Product'] }>;
  OrderIssueReason: OrderIssueReason;
  OrderItem: ResolverTypeWrapper<Omit<OrderItem, 'product'> & { product: ResolversTypes['Product'] }>;
  OrderPlaced: ResolverTypeWrapper<Omit<OrderPlaced, 'order'> & { order: ResolversTypes['Order'] }>;
  OrderStatus: OrderStatus;
  PageInfo: ResolverTypeWrapper<PageInfo>;
  Product: ResolverTypeWrapper<ProductModel>;
  ProductConnection: ResolverTypeWrapper<Omit<ProductConnection, 'nodes'> & { nodes: Array<ResolversTypes['Product']> }>;
  ProductSales: ResolverTypeWrapper<Omit<ProductSales, 'product'> & { product: ResolversTypes['Product'] }>;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  RecordStockMovementInput: RecordStockMovementInput;
  RecordStockMovementResult: ResolverTypeWrapper<ResolversUnionTypes<ResolversTypes>['RecordStockMovementResult']>;
  ReviewDecision: ReviewDecision;
  Role: Role;
  SalesReport: ResolverTypeWrapper<Omit<SalesReport, 'lowStockProducts' | 'sellers' | 'topProducts'> & { lowStockProducts: Array<ResolversTypes['Product']>, sellers: Array<ResolversTypes['SellerSales']>, topProducts: Array<ResolversTypes['ProductSales']> }>;
  SellerSales: ResolverTypeWrapper<Omit<SellerSales, 'seller'> & { seller: ResolversTypes['User'] }>;
  StockMovementConflict: ResolverTypeWrapper<Omit<StockMovementConflict, 'product'> & { product: ResolversTypes['Product'] }>;
  StockMovementConflictReason: StockMovementConflictReason;
  StockMovementKind: StockMovementKind;
  StockMovementRecorded: ResolverTypeWrapper<Omit<StockMovementRecorded, 'product'> & { product: ResolversTypes['Product'] }>;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  User: ResolverTypeWrapper<UserModel>;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  AuthPayload: Omit<AuthPayload, 'user'> & { user: ResolversParentTypes['User'] };
  Boolean: Scalars['Boolean']['output'];
  Category: Category;
  CreateOrderInput: CreateOrderInput;
  CreateOrderItemInput: CreateOrderItemInput;
  CreateOrderResult: ResolversUnionTypes<ResolversParentTypes>['CreateOrderResult'];
  Customer: Customer;
  DateTime: Scalars['DateTime']['output'];
  Float: Scalars['Float']['output'];
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  Mutation: Record<PropertyKey, never>;
  Order: OrderModel;
  OrderConflict: Omit<OrderConflict, 'issues'> & { issues: Array<ResolversParentTypes['OrderIssue']> };
  OrderConnection: Omit<OrderConnection, 'nodes'> & { nodes: Array<ResolversParentTypes['Order']> };
  OrderIssue: Omit<OrderIssue, 'product'> & { product: ResolversParentTypes['Product'] };
  OrderItem: Omit<OrderItem, 'product'> & { product: ResolversParentTypes['Product'] };
  OrderPlaced: Omit<OrderPlaced, 'order'> & { order: ResolversParentTypes['Order'] };
  PageInfo: PageInfo;
  Product: ProductModel;
  ProductConnection: Omit<ProductConnection, 'nodes'> & { nodes: Array<ResolversParentTypes['Product']> };
  ProductSales: Omit<ProductSales, 'product'> & { product: ResolversParentTypes['Product'] };
  Query: Record<PropertyKey, never>;
  RecordStockMovementInput: RecordStockMovementInput;
  RecordStockMovementResult: ResolversUnionTypes<ResolversParentTypes>['RecordStockMovementResult'];
  SalesReport: Omit<SalesReport, 'lowStockProducts' | 'sellers' | 'topProducts'> & { lowStockProducts: Array<ResolversParentTypes['Product']>, sellers: Array<ResolversParentTypes['SellerSales']>, topProducts: Array<ResolversParentTypes['ProductSales']> };
  SellerSales: Omit<SellerSales, 'seller'> & { seller: ResolversParentTypes['User'] };
  StockMovementConflict: Omit<StockMovementConflict, 'product'> & { product: ResolversParentTypes['Product'] };
  StockMovementRecorded: Omit<StockMovementRecorded, 'product'> & { product: ResolversParentTypes['Product'] };
  String: Scalars['String']['output'];
  User: UserModel;
};

export type AuthPayloadResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['AuthPayload'] = ResolversParentTypes['AuthPayload']> = {
  token?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  user?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
};

export type CategoryResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Category'] = ResolversParentTypes['Category']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type CreateOrderResultResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['CreateOrderResult'] = ResolversParentTypes['CreateOrderResult']> = {
  __resolveType: TypeResolveFn<'OrderConflict' | 'OrderPlaced', ParentType, ContextType>;
};

export type CustomerResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Customer'] = ResolversParentTypes['Customer']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  taxId?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export interface DateTimeScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['DateTime'], any> {
  name: 'DateTime';
}

export type MutationResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  createOrder?: Resolver<ResolversTypes['CreateOrderResult'], ParentType, ContextType, RequireFields<MutationCreateOrderArgs, 'input'>>;
  login?: Resolver<ResolversTypes['AuthPayload'], ParentType, ContextType, RequireFields<MutationLoginArgs, 'email' | 'password'>>;
  recordStockMovement?: Resolver<ResolversTypes['RecordStockMovementResult'], ParentType, ContextType, RequireFields<MutationRecordStockMovementArgs, 'input'>>;
  registerPushDevice?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationRegisterPushDeviceArgs, 'token'>>;
  reviewOrder?: Resolver<ResolversTypes['Order'], ParentType, ContextType, RequireFields<MutationReviewOrderArgs, 'decision' | 'id'>>;
  unregisterPushDevice?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationUnregisterPushDeviceArgs, 'token'>>;
};

export type OrderResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Order'] = ResolversParentTypes['Order']> = {
  createdAt?: Resolver<ResolversTypes['DateTime'], ParentType, ContextType>;
  customer?: Resolver<ResolversTypes['Customer'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['OrderItem']>, ParentType, ContextType>;
  number?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  placedAt?: Resolver<ResolversTypes['DateTime'], ParentType, ContextType>;
  seller?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
  status?: Resolver<ResolversTypes['OrderStatus'], ParentType, ContextType>;
  subtotalCents?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  taxCents?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  totalCents?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type OrderConflictResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['OrderConflict'] = ResolversParentTypes['OrderConflict']> = {
  issues?: Resolver<Array<ResolversTypes['OrderIssue']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type OrderConnectionResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['OrderConnection'] = ResolversParentTypes['OrderConnection']> = {
  nodes?: Resolver<Array<ResolversTypes['Order']>, ParentType, ContextType>;
  pageInfo?: Resolver<ResolversTypes['PageInfo'], ParentType, ContextType>;
};

export type OrderIssueResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['OrderIssue'] = ResolversParentTypes['OrderIssue']> = {
  product?: Resolver<ResolversTypes['Product'], ParentType, ContextType>;
  reason?: Resolver<ResolversTypes['OrderIssueReason'], ParentType, ContextType>;
  requestedQuantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type OrderItemResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['OrderItem'] = ResolversParentTypes['OrderItem']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  product?: Resolver<ResolversTypes['Product'], ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  taxRateBps?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  unitPriceCents?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type OrderPlacedResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['OrderPlaced'] = ResolversParentTypes['OrderPlaced']> = {
  order?: Resolver<ResolversTypes['Order'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type PageInfoResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['PageInfo'] = ResolversParentTypes['PageInfo']> = {
  endCursor?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  hasNextPage?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
};

export type ProductResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Product'] = ResolversParentTypes['Product']> = {
  barcode?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  category?: Resolver<ResolversTypes['Category'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  imageUrl?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  lowStockThreshold?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  priceCents?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  sku?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  stock?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  taxRateBps?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type ProductConnectionResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['ProductConnection'] = ResolversParentTypes['ProductConnection']> = {
  nodes?: Resolver<Array<ResolversTypes['Product']>, ParentType, ContextType>;
  pageInfo?: Resolver<ResolversTypes['PageInfo'], ParentType, ContextType>;
};

export type ProductSalesResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['ProductSales'] = ResolversParentTypes['ProductSales']> = {
  product?: Resolver<ResolversTypes['Product'], ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  subtotalCents?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
};

export type QueryResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  customers?: Resolver<Array<ResolversTypes['Customer']>, ParentType, ContextType>;
  me?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
  orders?: Resolver<ResolversTypes['OrderConnection'], ParentType, ContextType, RequireFields<QueryOrdersArgs, 'first'>>;
  ordersToReview?: Resolver<ResolversTypes['OrderConnection'], ParentType, ContextType, RequireFields<QueryOrdersToReviewArgs, 'first'>>;
  products?: Resolver<ResolversTypes['ProductConnection'], ParentType, ContextType, RequireFields<QueryProductsArgs, 'first'>>;
  salesReport?: Resolver<ResolversTypes['SalesReport'], ParentType, ContextType, RequireFields<QuerySalesReportArgs, 'days'>>;
};

export type RecordStockMovementResultResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['RecordStockMovementResult'] = ResolversParentTypes['RecordStockMovementResult']> = {
  __resolveType: TypeResolveFn<'StockMovementConflict' | 'StockMovementRecorded', ParentType, ContextType>;
};

export type SalesReportResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['SalesReport'] = ResolversParentTypes['SalesReport']> = {
  approvedCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  approvedTotalCents?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  lowStockProducts?: Resolver<Array<ResolversTypes['Product']>, ParentType, ContextType>;
  pendingCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pendingTotalCents?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  sellers?: Resolver<Array<ResolversTypes['SellerSales']>, ParentType, ContextType>;
  topProducts?: Resolver<Array<ResolversTypes['ProductSales']>, ParentType, ContextType>;
};

export type SellerSalesResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['SellerSales'] = ResolversParentTypes['SellerSales']> = {
  orderCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  seller?: Resolver<ResolversTypes['User'], ParentType, ContextType>;
  totalCents?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
};

export type StockMovementConflictResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['StockMovementConflict'] = ResolversParentTypes['StockMovementConflict']> = {
  product?: Resolver<ResolversTypes['Product'], ParentType, ContextType>;
  reason?: Resolver<ResolversTypes['StockMovementConflictReason'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type StockMovementRecordedResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['StockMovementRecorded'] = ResolversParentTypes['StockMovementRecorded']> = {
  product?: Resolver<ResolversTypes['Product'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type UserResolvers<ContextType = GraphQLContext, ParentType extends ResolversParentTypes['User'] = ResolversParentTypes['User']> = {
  email?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  role?: Resolver<ResolversTypes['Role'], ParentType, ContextType>;
};

export type Resolvers<ContextType = GraphQLContext> = {
  AuthPayload?: AuthPayloadResolvers<ContextType>;
  Category?: CategoryResolvers<ContextType>;
  CreateOrderResult?: CreateOrderResultResolvers<ContextType>;
  Customer?: CustomerResolvers<ContextType>;
  DateTime?: GraphQLScalarType;
  Mutation?: MutationResolvers<ContextType>;
  Order?: OrderResolvers<ContextType>;
  OrderConflict?: OrderConflictResolvers<ContextType>;
  OrderConnection?: OrderConnectionResolvers<ContextType>;
  OrderIssue?: OrderIssueResolvers<ContextType>;
  OrderItem?: OrderItemResolvers<ContextType>;
  OrderPlaced?: OrderPlacedResolvers<ContextType>;
  PageInfo?: PageInfoResolvers<ContextType>;
  Product?: ProductResolvers<ContextType>;
  ProductConnection?: ProductConnectionResolvers<ContextType>;
  ProductSales?: ProductSalesResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  RecordStockMovementResult?: RecordStockMovementResultResolvers<ContextType>;
  SalesReport?: SalesReportResolvers<ContextType>;
  SellerSales?: SellerSalesResolvers<ContextType>;
  StockMovementConflict?: StockMovementConflictResolvers<ContextType>;
  StockMovementRecorded?: StockMovementRecordedResolvers<ContextType>;
  User?: UserResolvers<ContextType>;
};

