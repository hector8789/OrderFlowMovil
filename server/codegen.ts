import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: './schema.graphql',
  generates: {
    './src/graphql/types.generated.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        useTypeImports: true,
        enumsAsTypes: true,
        contextType: './context.ts#GraphQLContext',
        scalars: { DateTime: 'Date', ID: 'string' },
        mappers: {
          User: '../domain/models.ts#User as UserModel',
          Product: '../domain/models.ts#Product as ProductModel',
          Order: '../domain/models.ts#Order as OrderModel',
        },
      },
    },
  },
};

export default config;
