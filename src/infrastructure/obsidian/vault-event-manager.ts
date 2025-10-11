/**
 * Vault Event Manager
 *
 * Centralized event management for Obsidian vault changes.
 * Follows Obsidian plugin best practices using registerEvent() for automatic cleanup.
 */

import type { App, Plugin } from "obsidian";
import { TFile } from "obsidian";
import { DebounceMap } from "../shared/debouncer";
import { PluginWriteTracker } from "./write-tracker";
import { ContentHashCache } from "./content-hash-service";

/**
 * Event handler types
 */
export type FileChangeHandler = (file: TFile, teamId: string) => Promise<void>;
export type KanbanChangeHandler = (
  file: TFile,
  teamId: string,
) => Promise<void>;

/**
 * Team-specific handler registration
 */
interface TeamHandlers {
  teamId: string;
  fileChangeHandler?: FileChangeHandler;
  kanbanChangeHandler?: KanbanChangeHandler;
}

/**
 * Vault Event Manager
 *
 * Single centralized event manager for the entire plugin.
 * Routes events to appropriate team handlers based on file paths.
 */
export class VaultEventManager {
  private enabled = false;
  private teamHandlers = new Map<string, TeamHandlers>();

  // Shared infrastructure
  private debouncer = new DebounceMap(1000); // 1 second debounce
  private writeTracker = new PluginWriteTracker(2000); // 2 second write tracking
  private contentHashCache = new ContentHashCache();

  constructor(
    private app: App,
    private plugin: Plugin,
  ) {}

  /**
   * Register team-specific handlers
   */
  registerTeamHandlers(teamId: string, handlers: Partial<TeamHandlers>) {
    this.teamHandlers.set(teamId, {
      teamId,
      ...handlers,
    });
  }

  /**
   * Unregister team handlers
   */
  unregisterTeamHandlers(teamId: string) {
    this.teamHandlers.delete(teamId);
  }

  /**
   * Start watching vault changes
   * Uses Obsidian's registerEvent for automatic cleanup
   */
  start() {
    if (this.enabled) {
      return;
    }

    this.enabled = true;

    // Register metadata change handler
    this.plugin.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        void this.handleMetadataChange(file);
      }),
    );

    // Register file modify handler for kanban boards
    this.plugin.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof TFile && file.path.endsWith("TRACKER.md")) {
          void this.handleKanbanChange(file);
        }
      }),
    );

    console.log("[VaultEventManager] Started watching vault changes");
  }

  /**
   * Stop watching vault changes (called automatically by Obsidian on plugin unload)
   */
  stop() {
    if (!this.enabled) {
      return;
    }

    // Clear caches
    this.debouncer.cancelAll();
    this.writeTracker.clear();
    this.contentHashCache.clear();
    this.teamHandlers.clear();

    this.enabled = false;

    console.log("[VaultEventManager] Stopped watching vault changes");
  }

  /**
   * Mark file write by plugin (prevent sync loop)
   */
  markPluginWrite(filePath: string) {
    this.writeTracker.markWrite(filePath);
  }

  /**
   * Handle metadata change event
   */
  private async handleMetadataChange(file: TFile) {
    // Skip if plugin wrote this file
    if (this.writeTracker.wasRecentlyWritten(file.path)) {
      console.log(
        `[VaultEventManager] Skipping file ${file.path} (written by plugin)`,
      );
      return;
    }

    // Skip non-markdown files
    if (!file.path.endsWith(".md")) {
      return;
    }

    // Skip kanban tracker files (handled separately)
    if (file.path.endsWith("TRACKER.md")) {
      return;
    }

    // Debounce the change
    this.debouncer.debounce(file.path, async () => {
      // Find team that owns this file
      const teamId = this.findTeamForFile(file.path);
      if (!teamId) {
        return; // File doesn't belong to any team
      }

      const handlers = this.teamHandlers.get(teamId);
      if (handlers?.fileChangeHandler) {
        try {
          await handlers.fileChangeHandler(file, teamId);
        } catch (error) {
          console.error(
            `[VaultEventManager] Error handling file change for team ${teamId}:`,
            error,
          );
        }
      }
    });
  }

  /**
   * Handle kanban board change event
   */
  private async handleKanbanChange(file: TFile) {
    // Skip if plugin wrote this file
    if (this.writeTracker.wasRecentlyWritten(file.path)) {
      console.log(
        `[VaultEventManager] Skipping kanban ${file.path} (written by plugin)`,
      );
      return;
    }

    // Check content hash to avoid unnecessary processing
    const content = await this.app.vault.read(file);
    if (!this.contentHashCache.hasChanged(file.path, content)) {
      return;
    }

    // Debounce the change
    this.debouncer.debounce(file.path, async () => {
      // Find team that owns this kanban board
      const teamId = this.findTeamForFile(file.path);
      if (!teamId) {
        return; // Kanban doesn't belong to any team
      }

      const handlers = this.teamHandlers.get(teamId);
      if (handlers?.kanbanChangeHandler) {
        try {
          await handlers.kanbanChangeHandler(file, teamId);
        } catch (error) {
          console.error(
            `[VaultEventManager] Error handling kanban change for team ${teamId}:`,
            error,
          );
        }
      }
    });
  }

  /**
   * Find which team owns a file based on its path
   * This should be improved to use team folder configurations
   */
  private findTeamForFile(filePath: string) {
    // For now, return the first team if only one exists
    // In a proper implementation, this would check team folder configurations
    if (this.teamHandlers.size === 1) {
      return Array.from(this.teamHandlers.keys())[0] ?? null;
    }

    // TODO: Implement proper team folder matching based on settings
    // For now, try to match based on folder structure
    for (const [teamId, handlers] of this.teamHandlers.entries()) {
      // This is a placeholder - should check against team folder settings
      if (filePath.includes(teamId)) {
        return teamId;
      }
    }

    return null;
  }

  /**
   * Get shared debouncer (for external use if needed)
   */
  getDebouncer() {
    return this.debouncer;
  }

  /**
   * Get shared write tracker (for external use if needed)
   */
  getWriteTracker() {
    return this.writeTracker;
  }

  /**
   * Get shared content hash cache (for external use if needed)
   */
  getContentHashCache() {
    return this.contentHashCache;
  }
}

