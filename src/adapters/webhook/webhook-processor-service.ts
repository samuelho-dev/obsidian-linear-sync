/**
 * Webhook Processor Service
 *
 * Processes webhook events from in-memory queue.
 * Replaces file-based ProcessWebhooksUseCase.
 */

import type { App } from "obsidian";
import type { LinearClient } from "../linear/linear-client";
import type { SyncOrchestrator } from "../../domain/sync/sync-orchestrator";
import type { WebhookEvent } from "./types";
import type { TeamConfig, SyncFieldConfig } from "../../config/settings";
import type { WebhookEndpointService } from "./webhook-endpoint-service";

/**
 * Webhook Processor Service
 *
 * Processes events from in-memory queue and triggers sync.
 */
export class WebhookProcessorService {
  private processingInterval?: number;
  private isProcessing = false;
  private processedIds = new Set<string>();
  private readonly PROCESSING_INTERVAL_MS = 2000; // 2 seconds

  constructor(
    private app: App,
    private linearClient: LinearClient,
    private syncOrchestrator: SyncOrchestrator,
    private endpointService: WebhookEndpointService,
    private maxRetries: number,
    private teamConfigs: Record<string, TeamConfig>,
  ) {}

  /**
   * Start processing webhook events
   */
  start() {
    if (this.processingInterval) {
      return; // Already started
    }

    this.processingInterval = window.setInterval(
      () => void this.processQueue(),
      this.PROCESSING_INTERVAL_MS,
    );

    console.log(
      `[Webhook Processor] Started (${this.PROCESSING_INTERVAL_MS}ms interval)`,
    );
  }

  /**
   * Stop processing
   */
  stop() {
    if (this.processingInterval) {
      window.clearInterval(this.processingInterval);
      delete (this as any).processingInterval;
    }
    console.log("[Webhook Processor] Stopped");
  }

  /**
   * Process events from queue
   */
  private async processQueue() {
    if (this.isProcessing) {
      return;
    }

    const queueSize = this.endpointService.getQueueSize();
    if (queueSize === 0) {
      return;
    }

    this.isProcessing = true;

    try {
      // Dequeue batch of events
      const events = this.endpointService.dequeueEvents(10);

      console.log(
        `[Webhook Processor] Processing ${events.length} event(s)`,
      );

      for (const event of events) {
        try {
          // Skip if already processed
          if (this.processedIds.has(event.id)) {
            continue;
          }

          // Process event
          const success = await this.processEvent(event);

          if (success) {
            this.processedIds.add(event.id);
          } else {
            // Re-queue if under retry limit
            if ((event.retries || 0) < this.maxRetries) {
              event.retries = (event.retries || 0) + 1;
              // Access private eventQueue to re-add
              (this.endpointService as any).eventQueue.push(event);
            } else {
              console.warn(
                `[Webhook Processor] Max retries reached for ${event.id}`,
              );
            }
          }
        } catch (error) {
          console.error(
            `[Webhook Processor] Event processing error:`,
            error,
          );
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Process single webhook event
   */
  private async processEvent(event: WebhookEvent): Promise<boolean> {
    // Only handle Issue events
    if (event.type !== "Issue") {
      return true; // Skip non-issue events
    }

    const issueId = event.data?.id as string;
    const teamId = event.data?.teamId as string;

    if (!issueId || !teamId) {
      console.warn("[Webhook Processor] Missing issue/team ID");
      return false;
    }

    // Get team config
    const teamConfig = this.teamConfigs[teamId];
    if (!teamConfig || !teamConfig.enabled) {
      console.log(
        `[Webhook Processor] Team ${teamId} not enabled, skipping`,
      );
      return true;
    }

    try {
      // Fetch fresh issue data
      const issue = await this.linearClient.fetchIssue(issueId);
      if (!issue) {
        console.warn(`[Webhook Processor] Issue not found: ${issueId}`);
        return false;
      }

      // Sync via orchestrator
      const syncFields: SyncFieldConfig = {
        priority: true,
        estimate: true,
        dueDate: true,
        assignee: true,
        labels: true,
      };

      await this.syncOrchestrator.syncSingleIssue(
        issue,
        teamConfig,
        syncFields,
      );

      console.log(
        `[Webhook Processor] Synced issue: ${issue.identifier}`,
      );
      return true;
    } catch (error) {
      console.error(
        `[Webhook Processor] Failed to sync issue:`,
        error,
      );
      return false;
    }
  }

  /**
   * Clear processed IDs cache
   */
  clearCache() {
    this.processedIds.clear();
  }
}
