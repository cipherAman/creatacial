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
    maskError(error: unknown, _message: string, isDev?: boolean) {
      const gqlErr = error instanceof GraphQLError ? error : null;
      const originalError = gqlErr?.originalError ?? error;

      if (originalError instanceof AppError) {
        return new GraphQLError(originalError.message, {
          nodes: gqlErr?.nodes,
          source: gqlErr?.source,
          positions: gqlErr?.positions,
          path: gqlErr?.path,
          originalError,
          extensions: {
            code: originalError.code,
            statusCode: originalError.statusCode,
            ...(originalError instanceof ValidationError ? { fields: originalError.fields } : {}),
          },
        });
      }

      // Pass through native GraphQL validation/syntax errors (no wrapped originalError)
      if (gqlErr && !gqlErr.originalError) {
        return gqlErr;
      }

      return isDev && gqlErr
        ? gqlErr
        : new GraphQLError("Unexpected error.", {
            nodes: gqlErr?.nodes,
            source: gqlErr?.source,
            positions: gqlErr?.positions,
            path: gqlErr?.path,
          });
    },
  },
});

export async function GET(request: Request) {
  return yoga.handle(request);
}

export async function POST(request: Request) {
  return yoga.handle(request);
}
