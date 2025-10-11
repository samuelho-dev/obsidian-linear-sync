/**
 * Kanban Parser
 *
 * Pure parsing logic - extracts issue positions from kanban markdown.
 * No file I/O, no change detection - just data extraction.
 */

import type { TeamConfig } from "../../config/settings";

/**
 * Parsed kanban board structure
 */
export interface ParsedKanbanBoard {
  /** Map of column name to issue identifiers */
  columnToIssues: Map<string, string[]>;
  /** Map of issue identifier to column name (reverse index) */
  issueToColumn: Map<string, string>;
  /** Last updated timestamp from file */
  lastUpdated: string | undefined;
}

/**
 * Kanban Parser
 *
 * Parses kanban board markdown to extract issue positions and structure.
 */
export class KanbanParser {
  /**
   * Parse kanban board markdown
   *
   * Uses simple markdown format with ## headers for columns.
   *
   * @param content - Markdown content of kanban board
   * @param teamConfig - Team configuration for column mapping
   * @returns Parsed kanban board structure
   */
  parseBoard(content: string, teamConfig: TeamConfig) {
    const columnToIssues = new Map<string, string[]>();
    const issueToColumn = new Map<string, string>();

    // Extract last updated timestamp
    const lastUpdatedMatch = content.match(/\*Last updated: ([^*]+)\*/);
    const lastUpdated = lastUpdatedMatch ? lastUpdatedMatch[1] : undefined;

    // Remove frontmatter if present
    const contentWithoutFrontmatter = content.replace(
      /^---\n[\s\S]*?\n---\n/,
      "",
    );

    // Parse columns (uses ## for column headers)
    const sections = contentWithoutFrontmatter.split(/^## /m);

    for (const section of sections) {
      if (!section.trim()) continue;

      const lines = section.split("\n");
      const columnName = lines[0]?.trim();
      if (!columnName) continue;

      const issues: string[] = [];
      for (const line of lines.slice(1)) {
        // Extract Linear issue identifiers from wiki links
        // Supports: [[path/Overview.md|ENG-123]], [[path/ENG-123]], [[ENG-123]]
        const wikiLinkMatch = line.match(/\[\[([^\]]+)\]\]/);
        if (wikiLinkMatch && wikiLinkMatch[1]) {
          // Extract identifier from wiki link
          const link = wikiLinkMatch[1];
          // Could be: "ENG-123" or "path/ENG-123" or "path/Overview|ENG-123"
          const identifierMatch = link.match(/([A-Z]+-\d+)/);
          if (identifierMatch && identifierMatch[1]) {
            const identifier = identifierMatch[1];
            issues.push(identifier);
            issueToColumn.set(identifier, columnName);
          }
        }
      }

      if (issues.length > 0) {
        columnToIssues.set(columnName, issues);
      }
    }

    return {
      columnToIssues,
      issueToColumn,
      lastUpdated,
    };
  }

  /**
   * Check if kanban board content is valid
   *
   * @param content - Markdown content
   * @returns True if content looks like a kanban board
   */
  isValidKanbanBoard(content: string) {
    // Must have at least one ## header (column)
    return /^## /m.test(content);
  }

  /**
   * Map column name to state ID
   *
   * @param columnName - Kanban column name
   * @param teamConfig - Team configuration
   * @returns State ID or null if not found
   */
  mapColumnToStateId(columnName: string, teamConfig: TeamConfig) {
    // Find state config with matching kanban column
    const stateConfig = teamConfig.stateConfigs.find(
      (s) => s.kanbanColumn === columnName,
    );

    return stateConfig?.stateId || null;
  }

  /**
   * Detect changes between two parsed boards
   *
   * @param oldBoard - Previous kanban board state
   * @param newBoard - Current kanban board state
   * @returns Array of issue moves (identifier → new column)
   */
  detectBoardChanges(
    oldBoard: ParsedKanbanBoard | null,
    newBoard: ParsedKanbanBoard,
  ) {
    if (!oldBoard) {
      // First parse - no changes
      return [];
    }

    const changes: Array<{
      identifier: string;
      oldColumn: string | undefined;
      newColumn: string;
    }> = [];

    // Check each issue in new board
    for (const [identifier, newColumn] of newBoard.issueToColumn.entries()) {
      const oldColumn = oldBoard.issueToColumn.get(identifier);

      // If column changed, record it
      if (oldColumn !== newColumn) {
        changes.push({
          identifier,
          oldColumn,
          newColumn,
        });
      }
    }

    return changes;
  }
}
