// ─── Custom Error Classes ───────────────────────────────
// Structured error handling across all service layers

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = "INTERNAL_ERROR",
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = "Authentication required") {
    super(message, 401, "UNAUTHENTICATED");
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = "Insufficient permissions") {
    super(message, 403, "FORBIDDEN");
  }
}

export class ValidationError extends AppError {
  public readonly fields?: Record<string, string>;

  constructor(message: string, fields?: Record<string, string>) {
    super(message, 400, "VALIDATION_ERROR");
    this.fields = fields;
  }
}

export class NotFoundError extends AppError {
  constructor(entity: string, id?: string) {
    super(
      id ? `${entity} with id '${id}' not found` : `${entity} not found`,
      404,
      "NOT_FOUND"
    );
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, "CONFLICT");
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfter: number;

  constructor(retryAfter: number = 60) {
    super("Too many requests. Please try again later.", 429, "RATE_LIMITED");
    this.retryAfter = retryAfter;
  }
}

export class PlatformError extends AppError {
  public readonly platform: string;

  constructor(platform: string, message: string) {
    super(`${platform}: ${message}`, 502, "PLATFORM_ERROR");
    this.platform = platform;
  }
}

export class MediaError extends AppError {
  constructor(message: string) {
    super(message, 400, "MEDIA_ERROR");
  }
}

export class LimitExceededError extends AppError {
  constructor(message: string = "Resource limit exceeded") {
    super(message, 403, "LIMIT_EXCEEDED");
  }
}

// ─── Error Formatter ────────────────────────────────────

export function formatError(error: unknown): {
  message: string;
  code: string;
  statusCode: number;
  fields?: Record<string, string>;
} {
  if (error instanceof AppError) {
    return {
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      ...(error instanceof ValidationError && error.fields
        ? { fields: error.fields }
        : {}),
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      code: "INTERNAL_ERROR",
      statusCode: 500,
    };
  }

  return {
    message: "An unexpected error occurred",
    code: "UNKNOWN_ERROR",
    statusCode: 500,
  };
}
