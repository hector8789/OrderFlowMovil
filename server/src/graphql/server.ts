import { readFileSync } from 'node:fs';
import { ApolloServer, type ApolloServerPlugin } from '@apollo/server';
import { unwrapResolverError } from '@apollo/server/errors';
import { DomainError } from '../domain/errors.ts';
import type { GraphQLContext } from './context.ts';
import { resolvers } from './resolvers.ts';

const typeDefs = readFileSync(new URL('../../schema.graphql', import.meta.url), 'utf8');

export function createGraphQLServer(plugins: ApolloServerPlugin[] = []): ApolloServer<GraphQLContext> {
  return new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers,
    plugins,
    includeStacktraceInErrorResponses: false,
    formatError(formatted, error) {
      const cause = unwrapResolverError(error);
      if (cause instanceof DomainError) {
        return { ...formatted, message: cause.message, extensions: { code: cause.code } };
      }
      if (formatted.extensions?.code === 'INTERNAL_SERVER_ERROR') {
        // El detalle se queda en el servidor: podría incluir SQL o datos internos.
        console.error(cause);
        return { ...formatted, message: 'Error interno del servidor' };
      }
      return formatted;
    },
  });
}
