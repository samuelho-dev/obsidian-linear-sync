/**
 * Kanban Change Detector
 *
 * Domain logic for detecting user-initiated moves in kanban boards.
 * Pure domain logic - no Obsidian file watching infrastructure.
 */

import type { TeamConfig } from "../../config/settings";
import type { ParsedKanbanBoard } from "./kanban-parser";

/**
 * Detected kanban change
 */
export interface KanbanChange {
  /** Issue identifier that moved */
  identifier: string;
  /** Previous column name */
  oldColumn: string | undefined;
  /** New column name */
  newColumn: string;
  /** New state ID (mapped from column) */
  newStateId: string | null;
  /** Team ID */
  teamId: string;
  /** Team configuration */
  teamConfig: TeamConfig;
  /** Kanban file path */
  kanbanPath: string;
}

/**
 * Board comparison result
 */
export interface BoardComparison {
  /** Issue identifier */
  identifier: string;
  /** Previous column name */
  oldColumn: string | undefined;
  /** New column name */
  newColumn: string;
}

/**
 * Kanban Change Detector
 *
 * Detects user-initiated issue moves between kanban columns.
 * Focuses on pure domain logic without file watching infrastructure.
 */
export class KanbanChangeDetector {
  private contentCache = new Map<string, string>();

  /**
   * Get cached content for a file
   */
  getCachedContent(filePath: string) {
    return this.contentCache.get(filePath);
  }

  /**
   * Update cached content for a file
   */
  updateCache(filePath: string, content: string) {
    this.contentCache.set(filePath, content);
  }

  /**
   * Detect changes between two parsed boards
   *
   * @param oldBoard - Previous kanban board state
   * @param newBoard - Current kanban board state
   * @returns Array of board comparisons (identifier → column changes)
   */
  detectBoardChanges(
    oldBoard: ParsedKanbanBoard | null,
    newBoard: ParsedKanbanBoard,
  ) {
    if (!oldBoard) {
      // First parse - no changes
      return [];
    }

    const changes: BoardComparison[] = [];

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
   * Build kanban changes from board comparisons
   *
   * Enriches basic comparisons with team context and state mappings.
   *
   * @param comparisons - Board comparisons
   * @param teamId - Team ID
   * @param teamConfig - Team configuration
   * @param kanbanPath - Kanban board file path
   * @returns Array of kanban changes ready for sync
   */
  buildKanbanChanges(
    comparisons: BoardComparison[],
    teamId: string,
    teamConfig: TeamConfig,
    kanbanPath: string,
  ) {
    const changes: KanbanChange[] = [];

    for (const comparison of comparisons) {
      // Map column name to state ID
      const newStateId = this.mapColumnToStateId(
        comparison.newColumn,
        teamConfig,
      );

      if (!newStateId) {
        console.warn(
          `[Kanban Change Detector] No state mapping for column: ${comparison.newColumn}`,
        );
        continue;
      }

      const change: KanbanChange = {
        identifier: comparison.identifier,
        oldColumn: comparison.oldColumn,
        newColumn: comparison.newColumn,
        newStateId,
        teamId,
        teamConfig,
        kanbanPath,
      };

      changes.push(change);
    }

    return changes;
  }

  /**
   * Filter out invalid changes
   *
   * Validates changes before they're applied to Linear.
   *
   * @param changes - Kanban changes
   * @returns Filtered valid changes
   */
  filterValidChanges(changes: KanbanChange[]) {
    return changes.filter((change) => {
      // Must have a valid state mapping
      if (!change.newStateId) {
        console.warn(
          `[Kanban Change Detector] Invalid state ID for ${change.identifier}`,
        );
        return false;
      }

      // Must have a column change (not just a new issue)
      if (change.oldColumn === change.newColumn) {
        return false;
      }

      return true;
    });
  }
}
