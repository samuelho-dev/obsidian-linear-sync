/**
 * Unified Change Detector
 *
 * Consolidated change detection for all sync operations.
 * Combines frontmatter, kanban, and other change detection logic.
 */

import type { Issue } from "../../types/linear";
import type { SyncFieldConfig } from "../../config/settings";

/**
 * Field change detected between vault and Linear
 */
export interface FieldChange {
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

/**
 * Kanban change (card moved between columns)
 */
export interface KanbanChange {
  issueId: string;
  identifier: string;
  fromColumn: string;
  toColumn: string;
}

/**
 * Unified Change Detector
 *
 * Single service for all change detection needs.
 * Simplifies the architecture by consolidating change detection logic.
 */
export class UnifiedChangeDetector {
  constructor() {
    // Simplified change detector
  }

  /**
   * Detect frontmatter changes between vault and Linear
   */
  async detectFrontmatterChanges(
    metadata: Record<string, unknown>,
    issue: Issue,
    syncFields: SyncFieldConfig,
  ) {
    const changes: FieldChange[] = [];

    // Check state change
    if (metadata.linear_state && issue.state) {
      const state = await issue.state;
      const currentState = state?.name || "";
      const newState = metadata.linear_state as string;

      if (currentState !== newState) {
        changes.push({
          field: "state",
          oldValue: currentState,
          newValue: newState,
        });
      }
    }

    // Check priority change (if enabled)
    if (syncFields.priority && "priority" in metadata) {
      const priority = Number(metadata.priority);
      if (!isNaN(priority) && issue.priority !== priority) {
        changes.push({
          field: "priority",
          oldValue: issue.priority,
          newValue: priority,
        });
      }
    }

    // Check estimate change (if enabled)
    if (syncFields.estimate && "estimate" in metadata) {
      const estimate = Number(metadata.estimate);
      if (!isNaN(estimate) && issue.estimate !== estimate) {
        changes.push({
          field: "estimate",
          oldValue: issue.estimate,
          newValue: estimate,
        });
      }
    }

    // Check due date change (if enabled)
    if (syncFields.dueDate && "due_date" in metadata) {
      const dueDate = metadata.due_date as string | null;
      if (dueDate !== issue.dueDate) {
        changes.push({
          field: "dueDate",
          oldValue: issue.dueDate,
          newValue: dueDate,
        });
      }
    }

    // Check assignee change (if enabled)
    if (syncFields.assignee && "assignee_id" in metadata) {
      const assigneeId = metadata.assignee_id as string | null;
      const assignee = issue.assignee ? await issue.assignee : null;
      const currentAssigneeId = assignee?.id || null;

      if (assigneeId !== currentAssigneeId) {
        changes.push({
          field: "assignee",
          oldValue: currentAssigneeId,
          newValue: assigneeId,
        });
      }
    }

    return changes;
  }

  /**
   * Detect kanban board changes (cards moved between columns)
   */
  detectKanbanChanges(oldContent: string, newContent: string) {
    const changes: KanbanChange[] = [];

    // Parse old board state
    const oldPositions = this.parseKanbanBoard(oldContent);
    const newPositions = this.parseKanbanBoard(newContent);

    // Find moved cards
    for (const [issueId, newColumn] of newPositions.entries()) {
      const oldColumn = oldPositions.get(issueId);
      if (oldColumn && oldColumn !== newColumn) {
        // Extract identifier from the card
        const identifier = this.extractIdentifier(issueId, newContent);

        changes.push({
          issueId,
          identifier,
          fromColumn: oldColumn,
          toColumn: newColumn,
        });
      }
    }

    return changes;
  }

  /**
   * Parse kanban board content to extract card positions
   */
  private parseKanbanBoard(content: string) {
    const positions = new Map<string, string>();
    const lines = content.split("\n");

    let currentColumn = "";
    for (const line of lines) {
      // Detect column headers (## Column Name)
      if (line.startsWith("## ")) {
        currentColumn = line.substring(3).trim();
        continue;
      }

      // Detect cards (- [ ] [ENG-123](link))
      const cardMatch = line.match(/\[([A-Z]+-\d+)\]/);
      if (cardMatch && currentColumn) {
        // Extract Linear ID from the link if present
        const linkMatch = line.match(/linear_id=([a-f0-9-]+)/);
        const linearId = linkMatch ? linkMatch[1] : cardMatch[1];
        if (linearId) {
          positions.set(linearId, currentColumn);
        }
      }
    }

    return positions;
  }

  /**
   * Extract issue identifier from kanban content
   */
  private extractIdentifier(issueId: string, content: string) {
    // Look for the identifier pattern associated with this issue ID
    const regex = new RegExp(`\\[([A-Z]+-\\d+)\\].*linear_id=${issueId}`);
    const match = content.match(regex);
    return match?.[1] ?? issueId;
  }

  /**
   * Detect directory changes (file moved between state folders)
   */
  detectDirectoryChange(oldPath: string, newPath: string) {
    // Extract state from path (assumes folders named after states)
    const oldState = this.extractStateFromPath(oldPath);
    const newState = this.extractStateFromPath(newPath);

    if (oldState && newState && oldState !== newState) {
      return {
        fromState: oldState,
        toState: newState,
      };
    }

    return null;
  }

  /**
   * Extract state name from file path
   */
  private extractStateFromPath(path: string) {
    // Common state folder patterns
    const statePatterns = [
      /\/Backlog\//i,
      /\/Todo\//i,
      /\/In Progress\//i,
      /\/In Review\//i,
      /\/Done\//i,
      /\/Canceled\//i,
    ];

    for (const pattern of statePatterns) {
      const match = path.match(pattern);
      if (match) {
        // Extract the state name from the match
        return match[0].replace(/\//g, "").trim();
      }
    }

    return null;
  }

  /**
   * Check if content has actually changed (using hash)
   */
  hasContentChanged(oldContent: string, newContent: string) {
    // Simple string comparison for now
    // Could use a more sophisticated hash-based approach
    return oldContent !== newContent;
  }
}

