/**
 * Custom error types for type-safe error handling
 */

/**
 * Base error class for all Linear Sync errors
 */
export abstract class LinearSyncError extends Error {
  abstract readonly _tag: string;

  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Errors from Linear GraphQL API
 */
export class LinearApiError extends LinearSyncError {
  readonly _tag = "LinearApiError";

  constructor(
    message: string,
    cause?: unknown,
    public readonly statusCode?: number,
    public readonly graphqlErrors?: readonly {
      message: string;
      path?: readonly string[];
    }[],
  ) {
    super(message, cause);
  }

  static fromGraphQLErrors(
    errors: readonly { message: string; path?: readonly string[] }[],
  ) {
    const messages = errors.map((e) => e.message).join(", ");
    return new LinearApiError(
      `GraphQL errors: ${messages}`,
      undefined,
      undefined,
      errors,
    );
  }
}

/**
 * Errors during kanban board synchronization
 */
export class KanbanSyncError extends LinearSyncError {
  readonly _tag = "KanbanSyncError";

  constructor(
    message: string,
    public readonly issueId?: string,
    cause?: unknown,
  ) {
    super(message, cause);
  }
}

/**
 * Errors during directory/file operations
 */
export class DirectorySyncError extends LinearSyncError {
  readonly _tag = "DirectorySyncError";

  constructor(
    message: string,
    public readonly path?: string,
    cause?: unknown,
  ) {
    super(message, cause);
  }
}

/**
 * Errors during template processing
 */
export class TemplateProcessingError extends LinearSyncError {
  readonly _tag = "TemplateProcessingError";

  constructor(
    message: string,
    public readonly templatePath: string,
    cause?: unknown,
  ) {
    super(message, cause);
  }
}

/**
 * Errors during settings validation
 */
export class ValidationError extends LinearSyncError {
  readonly _tag = "ValidationError";

  constructor(
    message: string,
    public readonly field?: string,
    public readonly validationErrors?: readonly unknown[],
  ) {
    super(message);
  }
}

/**
 * Error when retry attempts are exhausted
 */
export class RetryExhaustedError extends LinearSyncError {
  readonly _tag = "RetryExhaustedError";

  constructor(
    public readonly attempts: number,
    public readonly lastError: Error,
  ) {
    super(
      `Retry exhausted after ${attempts} attempts: ${lastError.message}`,
      lastError,
    );
  }
}

/**
 * Error when operation times out
 */
export class TimeoutError extends LinearSyncError {
  readonly _tag = "TimeoutError";

  constructor(
    message: string,
    public readonly timeoutMs: number,
  ) {
    super(message);
  }
}

/**
 * Error when required dependency is missing
 */
export class DependencyError extends LinearSyncError {
  readonly _tag = "DependencyError";

  constructor(
    message: string,
    public readonly dependency: string,
  ) {
    super(message);
  }
}

/**
 * Discriminated union of all application errors
 */
export type AppError =
  | LinearApiError
  | KanbanSyncError
  | DirectorySyncError
  | TemplateProcessingError
  | ValidationError
  | RetryExhaustedError
  | TimeoutError
  | DependencyError;

/**
 * Type guard to check if error is a LinearSyncError
 */
export function isLinearSyncError(error: unknown): error is LinearSyncError {
  return error instanceof LinearSyncError;
}

/**
 * Type guard to check if error is an AppError (for better type narrowing)
 */
export function isAppError(error: unknown): error is AppError {
  return error instanceof LinearSyncError;
}

/**
 * Type guard to check if error is a specific error type
 */
export function isErrorOfType<T extends LinearSyncError>(
  error: unknown,
  tag: T["_tag"],
): error is T {
  return isLinearSyncError(error) && error._tag === tag;
}

/**
 * Get user-friendly error message from any error
 */
export function getUserFriendlyMessage(error: unknown) {
  if (isAppError(error)) {
    switch (error._tag) {
      case "LinearApiError":
        // TypeScript automatically narrows to LinearApiError
        if (error.statusCode === 401) {
          return "Invalid API key. Please check your Linear API key in settings.";
        }
        if (error.statusCode === 403) {
          return "Access denied. Your API key may not have permission for this team.";
        }
        if (error.statusCode === 429) {
          return "Rate limit exceeded. Please wait a moment and try again.";
        }
        return `Linear API error: ${error.message}`;

      case "KanbanSyncError":
        return `Kanban sync failed: ${error.message}`;

      case "DirectorySyncError":
        // TypeScript automatically narrows to DirectorySyncError
        return `Directory sync failed${error.path ? ` for ${error.path}` : ""}: ${error.message}`;

      case "TemplateProcessingError":
        // TypeScript automatically narrows to TemplateProcessingError
        return `Template error in ${error.templatePath}: ${error.message}`;

      case "ValidationError":
        // TypeScript automatically narrows to ValidationError
        return `Validation error${error.field ? ` for ${error.field}` : ""}: ${error.message}`;

      case "RetryExhaustedError":
        // TypeScript automatically narrows to RetryExhaustedError
        return `Operation failed after ${error.attempts} retries: ${error.lastError.message}`;

      case "TimeoutError":
        // TypeScript automatically narrows to TimeoutError
        return `Operation timed out after ${error.timeoutMs}ms: ${error.message}`;

      case "DependencyError":
        // TypeScript automatically narrows to DependencyError
        return `Missing dependency: ${error.dependency}. ${error.message}`;

      default: {
        // This should never happen if all AppError types are handled
        const exhaustiveCheck: never = error;
        return `Unexpected error: ${(exhaustiveCheck as LinearSyncError).message}`;
      }
    }
  }

  return String(error);
}
