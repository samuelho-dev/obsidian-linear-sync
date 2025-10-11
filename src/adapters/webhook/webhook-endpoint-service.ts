/**
 * Webhook Endpoint Service
 *
 * Registers custom HTTP endpoint with Local REST API plugin
 * to receive Linear webhook events.
 */

import type { App, PluginManifest } from "obsidian";
import type { WebhookEvent, WebhookRequest, WebhookResponse } from "./types";

/**
 * Local REST API plugin types
 */
interface LocalRestApiPublicApi {
  addRoute: (path: string) => {
    post: (handler: (req: WebhookRequest, res: WebhookResponse) => void) => void;
    get: (handler: (req: WebhookRequest, res: WebhookResponse) => void) => void;
  };
  unregister: () => void;
}

/**
 * Get Local REST API handle
 */
function getLocalRestApi(
  app: App,
  manifest: PluginManifest,
): LocalRestApiPublicApi | null {
  try {
    // Access the Local REST API plugin
    const plugin = (app as any).plugins?.plugins?.["obsidian-local-rest-api"];
    if (!plugin || !plugin.api) {
      return null;
    }

    // Get API handle for this plugin
    return plugin.api.requestHandler(manifest.id);
  } catch (error) {
    console.error("[Linear Sync] Failed to get Local REST API handle:", error);
    return null;
  }
}

/**
 * Webhook Endpoint Service
 *
 * Registers HTTP endpoint with Local REST API to receive Linear webhooks.
 */
export class WebhookEndpointService {
  private api?: LocalRestApiPublicApi | null;
  private eventQueue: WebhookEvent[] = [];
  private readonly MAX_QUEUE_SIZE = 1000;

  constructor(
    private app: App,
    private manifest: PluginManifest,
    private endpointPath: string,
    private webhookSecret?: string,
  ) {}

  /**
   * Register webhook endpoint with Local REST API
   */
  register() {
    try {
      // Get API handle
      this.api = getLocalRestApi(this.app, this.manifest);

      if (!this.api) {
        throw new Error("Local REST API plugin not available");
      }

      // TypeScript: assert api is not null at this point
      const api = this.api;

      // Register POST endpoint for webhooks
      this.api.addRoute(this.endpointPath).post((req, res) => {
        void this.handleWebhook(req, res);
      });

      console.log(
        `[Linear Sync] Webhook endpoint registered: ${this.endpointPath}`,
      );
    } catch (error) {
      console.error(
        "[Linear Sync] Failed to register webhook endpoint:",
        error,
      );
      throw error;
    }
  }

  /**
   * Unregister webhook endpoint
   */
  unregister() {
    if (this.api) {
      this.api.unregister();
      delete (this as any).api;
      console.log("[Linear Sync] Webhook endpoint unregistered");
    }
  }

  /**
   * Handle incoming webhook request
   */
  private async handleWebhook(req: WebhookRequest, res: WebhookResponse) {
    try {
      // Verify signature if secret is configured
      if (this.webhookSecret) {
        const signature = req.headers["x-linear-signature"];
        if (!signature) {
          res.status(401).json({ error: "Missing signature" });
          return;
        }

        const isValid = await this.verifySignature(
          JSON.stringify(req.body),
          signature,
        );
        if (!isValid) {
          res.status(401).json({ error: "Invalid signature" });
          return;
        }
      }

      // Parse webhook payload
      const event = this.parseWebhookPayload(req.body);

      // Add to queue (non-blocking)
      this.enqueueEvent(event);

      // Return success immediately
      res.status(200).json({
        success: true,
        message: "Webhook received",
        eventId: event.id,
      });
    } catch (error) {
      console.error("[Linear Sync] Webhook handling error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  /**
   * Verify Linear webhook signature using HMAC-SHA256
   */
  private async verifySignature(
    payload: string,
    signature: string,
  ): Promise<boolean> {
    if (!this.webhookSecret) {
      return false;
    }

    try {
      // Convert secret to key
      const encoder = new TextEncoder();
      const keyData = encoder.encode(this.webhookSecret);

      const key = await crypto.subtle.importKey(
        "raw",
        keyData,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign", "verify"],
      );

      // Sign payload
      const payloadData = encoder.encode(payload);
      const signatureBuffer = await crypto.subtle.sign(
        "HMAC",
        key,
        payloadData,
      );

      // Convert to hex string
      const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      // Compare signatures
      return signature === expectedSignature;
    } catch (error) {
      console.error("[Linear Sync] Signature verification failed:", error);
      return false;
    }
  }

  /**
   * Parse Linear webhook payload into event
   */
  private parseWebhookPayload(body: WebhookRequest["body"]): WebhookEvent {
    return {
      id: body.webhookId || crypto.randomUUID(),
      type: body.type,
      action: body.action,
      data: body.data || {},
      metadata: {
        receivedAt: new Date().toISOString(),
        ...(body.webhookId ? { webhookId: body.webhookId } : {}),
      },
      timestamp: body.createdAt || new Date().toISOString(),
      retries: 0,
    };
  }

  /**
   * Add event to in-memory queue
   */
  private enqueueEvent(event: WebhookEvent) {
    // Prevent queue overflow
    if (this.eventQueue.length >= this.MAX_QUEUE_SIZE) {
      console.warn(
        "[Linear Sync] Event queue full, dropping oldest event",
      );
      this.eventQueue.shift();
    }

    this.eventQueue.push(event);
    console.log(
      `[Linear Sync] Event queued: ${event.id} (queue size: ${this.eventQueue.length})`,
    );
  }

  /**
   * Dequeue events for processing (called by processor)
   */
  dequeueEvents(batchSize: number): WebhookEvent[] {
    return this.eventQueue.splice(0, batchSize);
  }

  /**
   * Get current queue size
   */
  getQueueSize(): number {
    return this.eventQueue.length;
  }

  /**
   * Clear all queued events
   */
  clearQueue() {
    this.eventQueue = [];
  }
}
