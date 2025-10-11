/**
 * Issue Metadata Builder
 *
 * Builds frontmatter metadata for Obsidian files from Linear issues.
 * Pure domain logic - no infrastructure dependencies.
 */

import type {
  Issue,
  WorkflowState,
  User,
  Project,
  Cycle,
  Team,
  Organization,
  IssueLabel,
} from "../../types/linear";
import { formatDate } from "../../utils/linear-formatters";
import type {
  IssueLabelConnection,
  CommentConnection,
  AttachmentConnection,
} from "@linear/sdk";
import type { SyncFieldConfig } from "../../config/settings";

/**
 * Issue Metadata Builder
 *
 * Transforms Linear issues into Obsidian frontmatter metadata.
 * Handles conditional field inclusion based on sync configuration.
 */
export class IssueMetadataBuilder {
  /**
   * Build frontmatter metadata for Obsidian files
   *
   * @param issue - Linear SDK Issue
   * @param syncFields - Field configuration (which fields to include)
   * @param teamId - Team ID for metadata
   * @param teamName - Team name for metadata
   * @returns Metadata object for frontmatter
   */
  async buildMetadata(
    issue: Issue,
    syncFields: SyncFieldConfig,
    teamId: string,
    teamName: string,
  ) {
    // Extract all Linear fields
    const extracted = await this.extractLinearFields(issue);

    // Build base metadata (always included)
    const metadata: Record<string, unknown> = {
      // Core sync fields
      linear_id: issue.id,
      linear_identifier: issue.identifier,
      linear_state: extracted.state?.name || "Unknown",
      linear_state_id: extracted.state?.id || "",
      linear_state_type: extracted.state?.type || "unknown",
      linear_team_id: extracted.team?.id || teamId,
      linear_team_name: extracted.team?.name || teamName,
      auto_sync: true,
      last_sync: new Date().toISOString(),

      // Dates
      created_at: formatDate(issue.createdAt),
      updated_at: formatDate(issue.updatedAt),
      started_at: formatDate(issue.startedAt),
      completed_at: formatDate(issue.completedAt),
      canceled_at: formatDate(issue.canceledAt),
      archived_at: formatDate(issue.archivedAt),

      // Creator
      creator_name: extracted.creator?.name || "",
      creator_email: extracted.creator?.email || "",

      // Cycle (Sprint)
      cycle_number: extracted.cycle?.number || 0,
      cycle_starts_at: formatDate(extracted.cycle?.startsAt),
      cycle_ends_at: formatDate(extracted.cycle?.endsAt),

      // Labels
      labels:
        extracted.labels?.nodes?.map((l: IssueLabel) => l.name).join(", ") ||
        "",

      // Parent issue (for subtasks)
      parent_identifier: extracted.parent?.identifier || "",
      parent_url: extracted.parent?.url || "",

      // Subtasks
      subtask_count: extracted.subtaskCount,

      // Relations
      blocks: extracted.blocks,
      blocked_by: extracted.blockedBy,

      // Engagement metrics
      comment_count: extracted.comments?.nodes?.length || 0,
      attachment_count: extracted.attachments?.nodes?.length || 0,
      customer_ticket_count: issue.customerTicketCount || 0,

      // Developer workflow
      branch_name: issue.branchName || "",
    };

    // Conditional fields based on syncFields configuration
    if (syncFields.priority) {
      metadata.priority = issue.priority;
    }

    if (syncFields.estimate) {
      metadata.estimate = issue.estimate || 0;
    }

    if (syncFields.dueDate && issue.dueDate) {
      metadata.due_date = formatDate(issue.dueDate);
    }

    if (extracted.assignee) {
      metadata.assignee = extracted.assignee.name;
      metadata.assignee_email = extracted.assignee.email || "";
    }

    if (extracted.project) {
      metadata.project = extracted.project.name;
      metadata.project_url = extracted.project.url || "";
    }

    return metadata;
  }

  /**
   * Extract all promise-based fields from Linear SDK
   *
   * @param issue - Linear SDK Issue
   * @returns Extracted fields with all promises resolved
   */
  private async extractLinearFields(issue: Issue) {
    // Await all promise-based fields from SDK
    const state: WorkflowState | null = issue.state ? await issue.state : null;
    const assignee: User | null = issue.assignee ? await issue.assignee : null;
    const creator: User | null = issue.creator ? await issue.creator : null;
    const project: Project | null = issue.project ? await issue.project : null;
    const cycle: Cycle | null = issue.cycle ? await issue.cycle : null;
    const parent: Issue | null = issue.parent ? await issue.parent : null;
    const team: Team | null = issue.team ? await issue.team : null;
    const labels: IssueLabelConnection | null = issue.labels
      ? await issue.labels()
      : null;
    const comments: CommentConnection | null = issue.comments
      ? await issue.comments()
      : null;
    const attachments: AttachmentConnection | null = issue.attachments
      ? await issue.attachments()
      : null;

    // Get organization from team
    const organization: Organization | null = team
      ? await team.organization
      : null;

    // Get subtask count
    const children = issue.children ? await issue.children() : null;
    const subtaskCount = children?.nodes?.length || 0;

    // Extract relations (blocks/blocked_by)
    const relations = issue.relations ? await issue.relations() : null;

    // Blocks relations
    const blocksRelations =
      relations?.nodes?.filter((r) => r.type === "blocks") || [];
    const blocksIdentifiers = await Promise.all(
      blocksRelations.map(async (r) => {
        const relatedIssue = r.relatedIssue ? await r.relatedIssue : null;
        return relatedIssue?.identifier || "";
      }),
    );
    const blocks = blocksIdentifiers.filter(Boolean).join(", ");

    // Blocked by relations
    const blockedByRelations =
      relations?.nodes?.filter((r) => r.type === "blocked") || [];
    const blockedByIdentifiers = await Promise.all(
      blockedByRelations.map(async (r) => {
        const relatedIssue = r.relatedIssue ? await r.relatedIssue : null;
        return relatedIssue?.identifier || "";
      }),
    );
    const blockedBy = blockedByIdentifiers.filter(Boolean).join(", ");

    return {
      state,
      assignee,
      creator,
      project,
      cycle,
      parent,
      team,
      organization,
      labels,
      comments,
      attachments,
      subtaskCount,
      blocks,
      blockedBy,
    };
  }
}
