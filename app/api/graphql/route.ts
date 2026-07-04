// ─── GraphQL API Route ──────────────────────────────────
// Thin endpoint — all logic delegated to services via schema resolvers

import { createYoga } from "graphql-yoga";
import { schema } from "@/graphql/schema";
import { createContext } from "@/graphql/context";
import { AppError, ValidationError } from "@/lib/utils/errors";
import { GraphQLError } from "graphql";

const yoga = createYoga({
  schema,
  context: ({ request }) => createContext(request),
  graphqlEndpoint: "/api/graphql",
  fetchAPI: { Response },
  maskedErrors: {
    maskError(error: any, message: string, isDev?: boolean) {
      const originalError = error?.originalError || error;
      if (originalError instanceof AppError) {
        return new GraphQLError(originalError.message, {
          nodes: error?.nodes,
          source: error?.source,
          positions: error?.positions,
          path: error?.path,
          originalError: originalError,
          extensions: {
            code: originalError.code,
            statusCode: originalError.statusCode,
            ...(originalError instanceof ValidationError ? { fields: originalError.fields } : {}),
          },
        });
      }
      if (error instanceof GraphQLError) {
        return error;
      }
      return isDev ? error : new GraphQLError("Unexpected error.", {
        nodes: error?.nodes,
        source: error?.source,
        positions: error?.positions,
        path: error?.path,
        originalError: error,
      });
    }
  }
});

export async function GET(request: Request) {
  return yoga.handle(request);
}

export async function POST(request: Request) {
  return yoga.handle(request);
}
