/**
 * Type augmentations for Obsidian internal APIs
 *
 * This file extends the official Obsidian type definitions to include
 * undocumented/internal APIs that are not part of the public API but
 * are commonly used by community plugins.
 *
 * IMPORTANT: These are internal APIs that may change without notice.
 * Use with caution and proper runtime validation.
 */

import "obsidian";
import type { Plugin, TFile } from "obsidian";

/**
 * Templater Plugin API Interface
 *
 * Third-party plugin with no official types
 */
interface TemplaterAPI {
  current_functions_object?: {
    user?: Record<string, unknown>;
  };
  parse_template(
    context: {
      target_file: TFile;
      run_mode: number;
    },
    content: string,
  );
}

/**
 * Templater Plugin Interface
 */
interface TemplaterPlugin extends Plugin {
  templater?: TemplaterAPI;
}

declare module "obsidian" {
  /**
   * Extends the App interface to include internal plugin management
   */
  interface App {
    /**
     * Internal plugin management system (undocumented API)
     *
     * @internal
     * @see https://github.com/obsidianmd/obsidian-api/discussions
     */
    plugins?: {
      /** Map of loaded community plugins indexed by plugin ID */
      plugins?: Record<string, Plugin | TemplaterPlugin>;

      /** Set of enabled plugin IDs */
      enabledPlugins?: Set<string>;
    };
  }
}
