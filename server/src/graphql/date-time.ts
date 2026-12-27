import { GraphQLError, GraphQLScalarType } from 'graphql';

export const DateTimeScalar = new GraphQLScalarType<Date, string>({
  name: 'DateTime',
  description: 'Fecha y hora ISO 8601 en UTC.',
  coerceOutputValue(value) {
    if (value instanceof Date) return value.toISOString();
    throw new GraphQLError('DateTime esperaba un Date');
  },
  coerceInputValue(value) {
    const date = typeof value === 'string' ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) throw new GraphQLError('Fecha inválida, usa ISO 8601');
    return date;
  },
});
