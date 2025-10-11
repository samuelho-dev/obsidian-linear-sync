/**
 * Obsidian Plugin Extensions
 *
 * Types for Obsidian app extensions and plugin interfaces.
 * Consolidates plugin-specific types and external plugin integrations.
 */

import type { TFile } from "obsidian";
import type { IssueMetadata } from "./linear";

/**
 * Obsidian Change
 *
 * Represents a file change detected in the Obsidian vault
 */
export interface ObsidianChange {
  /** The modified file */
  file: TFile;

  /** Parsed frontmatter metadata */
  metadata: IssueMetadata;

  /** Type of change detected */
  changeType: "created" | "updated" | "deleted";
}
