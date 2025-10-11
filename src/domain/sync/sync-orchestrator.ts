/**
 * Sync Orchestrator
 *
 * Consolidated orchestrator for bidirectional synchronization between Linear and Obsidian.
 * Combines pull (Linear → Vault) and push (Vault → Linear) orchestration.
 */

import type { App, TFile, Notice } from "obsidian";
import type { Issue } from "../../types/linear";
import type { TeamConfig, SyncFieldConfig } from "../../config/settings";
import type { LinearClient } from "../../adapters/linear/linear-client";
import type { VaultAdapter } from "../../adapters/obsidian/vault-adapter";

// Import domain services
import { IssueMetadataBuilder } from "../linear-to-vault/issue-metadata-builder";
import { IssueFileGenerator } from "../linear-to-vault/issue-file-generator";

/**
 * Sync result
 */
export interface SyncResult {
  issueCount: number;
  errors: string[];
}

/**
 * Update result from Linear API
 */
export interface UpdateResult {
  success: boolean;
  updatedFields: string[];
  errors: string[];
}

/**
 * Sync Orchestrator
 *
 * Single orchestrator handling all sync operations.
 * Simplifies the architecture by combining pull and push logic.
 */
export class SyncOrchestrator {
  // Services for Linear → Vault sync
  private metadataBuilder: IssueMetadataBuilder;
  private fileGenerator: IssueFileGenerator;

  constructor(
    private app: App,
    private linearClient: LinearClient,
    private vaultAdapter: VaultAdapter,
  ) {
    // Initialize Linear → Vault services
    this.metadataBuilder = new IssueMetadataBuilder();
    this.fileGenerator = new IssueFileGenerator(app, vaultAdapter);
  }

  // =====================================
  // Linear → Vault Sync (Pull Operations)
  // =====================================

  /**
   * Full sync from Linear to vault
   */
  async fullSync(teamConfig: TeamConfig, syncFields: SyncFieldConfig) {
    const errors: string[] = [];
    let issueCount = 0;

    // Fetch all issues from Linear
    const issues = await this.linearClient.fetchTeamIssues(teamConfig.teamId);

    // Process in batches for better performance
    const batchSize = 20;
    const batches = [];
    for (let i = 0; i < issues.length; i += batchSize) {
      batches.push(issues.slice(i, i + batchSize));
    }

    // Process each batch
    for (const batch of batches) {
      const results = await Promise.allSettled(
        batch.map((issue) =>
          this.syncSingleIssue(issue, teamConfig, syncFields),
        ),
      );

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          issueCount++;
        } else {
          const issue = batch[index];
          errors.push(
            `Failed to sync issue ${issue?.identifier || "unknown"}: ${String(result.reason)}`,
          );
        }
      });
    }

    // Kanban board update removed - handled separately

    return { issueCount, errors };
  }

  /**
   * Incremental sync from Linear to vault
   */
  async incrementalSync(
    teamConfig: TeamConfig,
    syncFields: SyncFieldConfig,
    since: Date,
  ) {
    const errors: string[] = [];
    let issueCount = 0;

    // Fetch changed issues from Linear
    const issues = await this.linearClient.fetchChangedIssues(
      teamConfig.teamId,
      since.toISOString(),
    );

    // Process in batches
    const batchSize = 10;
    const batches = [];
    for (let i = 0; i < issues.length; i += batchSize) {
      batches.push(issues.slice(i, i + batchSize));
    }

    // Process each batch
    for (const batch of batches) {
      const results = await Promise.allSettled(
        batch.map((issue) =>
          this.syncSingleIssue(issue, teamConfig, syncFields),
        ),
      );

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          issueCount++;
        } else {
          const issue = batch[index];
          errors.push(
            `Failed to sync issue ${issue?.identifier || "unknown"}: ${String(result.reason)}`,
          );
        }
      });
    }

    // Kanban board update removed - handled separately

    return { issueCount, errors };
  }

  /**
   * Sync single issue from Linear to vault
   */
  async syncSingleIssue(
    issue: Issue,
    teamConfig: TeamConfig,
    syncFields: SyncFieldConfig,
  ) {
    // Build metadata
    const metadata = await this.metadataBuilder.buildMetadata(
      issue,
      syncFields,
      teamConfig.teamId,
      teamConfig.teamName,
    );

    // Generate or update file
    // Use the team's base directory as the directory path
    const directoryPath = teamConfig.baseDirectory || teamConfig.teamName;
    await this.fileGenerator.generateFilesForIssue(
      issue,
      teamConfig,
      directoryPath,
      syncFields,
    );

    // Directory organization removed - handled at file generation level
  }

  // =====================================
  // Vault → Linear Sync (Push Operations)
  // =====================================

  /**
   * Handle metadata change from vault to Linear
   */
  async handleMetadataChange(
    file: TFile,
    teamConfig: TeamConfig,
    syncFields: SyncFieldConfig,
  ) {
    // Read file metadata
    const metadata = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (!metadata || !this.shouldSync(metadata)) {
      return;
    }

    const linearId = metadata.linear_id as string;
    const identifier = metadata.linear_identifier as string;

    console.log(
      `[SyncOrchestrator] Processing metadata change for ${identifier || linearId}`,
    );

    // Fetch current issue from Linear
    const issue = await this.linearClient.fetchIssue(linearId);
    if (!issue) {
      console.warn(`[SyncOrchestrator] Issue ${linearId} not found in Linear`);
      return;
    }

    // For now, we'll skip the actual change detection and update
    // This would need to be properly implemented with the new architecture
    console.log(`[SyncOrchestrator] Metadata change handling simplified`);
  }

  /**
   * Check if file should be synced
   */
  private shouldSync(metadata: Record<string, unknown> | null) {
    if (!metadata) return false;
    if (!metadata.linear_id) return false;
    if (metadata.auto_sync === false) return false;
    return true;
  }

  // =====================================
  // Kanban Board Operations
  // =====================================

  /**
   * Handle kanban board changes
   */
  async handleKanbanChanges(
    changes: Array<{ issueId: string; fromColumn: string; toColumn: string }>,
    workflowStates: Array<{ id: string; name: string }>,
  ) {
    for (const change of changes) {
      const targetState = workflowStates.find(
        (s) => s.name === change.toColumn,
      );
      if (!targetState) {
        console.warn(
          `[SyncOrchestrator] No workflow state found for column: ${change.toColumn}`,
        );
        continue;
      }

      try {
        await this.linearClient.updateIssueState(
          change.issueId,
          targetState.id,
        );
        console.log(
          `[SyncOrchestrator] Updated issue ${change.issueId} to state ${change.toColumn}`,
        );
      } catch (error) {
        console.error(
          `[SyncOrchestrator] Failed to update issue ${change.issueId}:`,
          error,
        );
      }
    }
  }

  /**
   * Refresh kanban board from Linear
   */
  async refreshKanbanBoard(teamConfig: TeamConfig) {
    // Kanban refresh simplified - handled separately
    console.log(
      `[SyncOrchestrator] Kanban refresh for team ${teamConfig.teamName}`,
    );
  }
}
