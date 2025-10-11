/**
 * Linear API Domain Types
 *
 * Re-exports Linear SDK types and defines app-specific extensions.
 *
 * IMPORTANT: We use @linear/sdk types directly instead of creating duplicates.
 * Only create wrapper types when adding app-specific metadata.
 */

// Re-export Linear SDK types for convenient import
// The SDK provides fully typed classes with proper field definitions
export type {
  Issue,
  WorkflowState,
  Team,
  User,
  Project,
  Cycle,
  Organization,
  IssueLabel,
  IssueRelation,
} from "@linear/sdk";

/**
 * Issue Metadata (from frontmatter)
 *
 * Metadata extracted from Obsidian file frontmatter for sync operations.
 */
export interface IssueMetadata {
  linear_id: string;
  linear_identifier: string;
  linear_state: string;
  linear_state_type: string;
  linear_team_id?: string;
  linear_team_name?: string;
  auto_sync: boolean;
  last_sync?: string;
}

/**
 * Prepared Issue Data for Templater
 *
 * Data structure passed to Templater templates for file generation.
 * Contains all Linear issue data transformed for template consumption.
 */
export interface PreparedIssueData {
  // Core fields
  readonly id: string;
  readonly identifier: string;
  readonly title: string;
  readonly description: string;
  readonly url: string;

  // State & Phase
  readonly state: string;
  readonly state_type: string;
  readonly state_color: string;
  readonly phase: string;

  // Team context
  readonly team_id: string;
  readonly team_name: string;
  readonly team_key: string;
  readonly workspace_name?: string;
  readonly workspace_id?: string;

  // Priority
  readonly priority: number;
  readonly priority_name: string;

  // Assignee
  readonly assignee: string;
  readonly assignee_email: string;

  // Dates
  readonly due_date: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly started_at: string;
  readonly completed_at: string;
  readonly canceled_at: string;
  readonly archived_at: string;

  // Creator
  readonly creator_name: string;
  readonly creator_email: string;

  // Project
  readonly project: string;
  readonly project_url: string;

  // Cycle (Sprint)
  readonly cycle_number: number;
  readonly cycle_starts_at: string;
  readonly cycle_ends_at: string;

  // Labels
  readonly labels: string;

  // Parent issue (for subtasks)
  readonly parent_identifier: string;
  readonly parent_url: string;

  // Subtasks count
  readonly subtask_count: number;

  // Relations
  readonly blocks: string;
  readonly blocked_by: string;

  // Estimate
  readonly estimate: number;

  // Engagement metrics
  readonly comment_count: number;
  readonly attachment_count: number;
  readonly customer_ticket_count: number;

  // Developer workflow
  readonly branch_name: string;

  // Directory context
  readonly directory: string;
}
