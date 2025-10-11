/**
 * Template Data Builder
 *
 * Prepares Linear issue data for template rendering.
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
import type { StateConfig } from "../../config/settings";
import { formatDate, getPriorityName } from "../../utils/linear-formatters";
import type {
  IssueLabelConnection,
  CommentConnection,
  AttachmentConnection,
} from "@linear/sdk";

/**
 * Template Data Builder
 *
 * Transforms Linear issues into template-ready data structures.
 * Provides ALL fields for templates (unlike metadata which is conditional).
 */
export class TemplateDataBuilder {
  /**
   * Prepare issue data for template rendering
   *
   * @param issue - Linear SDK Issue
   * @param stateConfig - State configuration
   * @param directory - Directory path for the issue
   * @param teamName - Team name
   * @param teamKey - Team key
   * @returns Prepared issue data for templates
   */
  async prepareIssueData(
    issue: Issue,
    stateConfig: StateConfig,
    directory: string,
    teamName: string,
    teamKey: string,
  ) {
    // Extract all Linear fields
    const extracted = await this.extractLinearFields(issue);

    // Build complete template data (always includes all fields)
    return {
      // Core fields
      id: issue.id,
      identifier: issue.identifier,
      title: issue.title,
      description: issue.description || "",
      url: issue.url,

      // State & Phase
      state: extracted.state?.name || "Unknown",
      state_type: extracted.state?.type || "unknown",
      state_color: extracted.state?.color || "#000000",
      phase: stateConfig.kanbanColumn,

      // Team context
      team_id: extracted.team?.id ?? "",
      team_name: teamName,
      team_key: teamKey,
      workspace_name: extracted.organization?.name || "",
      workspace_id: extracted.organization?.id || "",

      // Priority
      priority: issue.priority || 0,
      priority_name: getPriorityName(issue.priority || 0),

      // Assignee
      assignee: extracted.assignee?.name || "Unassigned",
      assignee_email: extracted.assignee?.email || "",

      // Creator
      creator_name: extracted.creator?.name || "",
      creator_email: extracted.creator?.email || "",

      // Dates
      due_date: formatDate(issue.dueDate),
      created_at: formatDate(issue.createdAt),
      updated_at: formatDate(issue.updatedAt),
      started_at: formatDate(issue.startedAt),
      completed_at: formatDate(issue.completedAt),
      canceled_at: formatDate(issue.canceledAt),
      archived_at: formatDate(issue.archivedAt),

      // Project
      project: extracted.project?.name || "",
      project_url: extracted.project?.url || "",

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

      // Subtasks count
      subtask_count: extracted.subtaskCount,

      // Relations
      blocks: extracted.blocks,
      blocked_by: extracted.blockedBy,

      // Estimate
      estimate: issue.estimate || 0,

      // Engagement metrics
      comment_count: extracted.comments?.nodes?.length || 0,
      attachment_count: extracted.attachments?.nodes?.length || 0,
      customer_ticket_count: issue.customerTicketCount || 0,

      // Developer workflow
      branch_name: issue.branchName || "",

      // Directory context
      directory,
    };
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
