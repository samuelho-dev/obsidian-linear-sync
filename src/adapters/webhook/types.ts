/**
 * Webhook Types
 *
 * Shared types for webhook endpoint and processor services.
 */

/**
 * Webhook event from Linear
 */
export interface WebhookEvent {
  /** Event ID */
  id: string;
  /** Event type (Issue, Comment, etc.) */
  type: string;
  /** Event action (create, update, remove) */
  action: string;
  /** Event data */
  data?: Record<string, unknown>;
  /** Event metadata */
  metadata?: {
    receivedAt: string;
    webhookId?: string;
    [key: string]: unknown;
  };
  /** Event timestamp */
  timestamp: string;
  /** Retry count */
  retries?: number;
}

/**
 * Webhook request interface (from Local REST API)
 */
export interface WebhookRequest {
  body: {
    webhookId?: string;
    type: string;
    action: string;
    data?: Record<string, unknown>;
    createdAt?: string;
    [key: string]: unknown;
  };
  headers: {
    'x-linear-signature'?: string;
    [key: string]: string | undefined;
  };
}

/**
 * Webhook response interface (to Local REST API)
 */
export interface WebhookResponse {
  status: (code: number) => WebhookResponse;
  json: (data: unknown) => void;
}
