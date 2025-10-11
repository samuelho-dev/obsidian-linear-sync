/**
 * Templater Integration - Integration with Templater community plugin
 *
 * Handles:
 * - Detection of Templater plugin
 * - Accessing Templater API safely with runtime type guards
 * - Processing templates with Linear data context
 * - Error handling for missing Templater
 *
 * Note: Templater is a third-party plugin without published TypeScript types.
 * We use runtime validation and type guards for safe integration.
 */

import type { App, TFile } from "obsidian";
import { Notice } from "obsidian";
import type { PreparedIssueData } from "../types/linear";

/**
 * Templater API interface (third-party plugin without official types)
 */
interface TemplaterAPI {
  current_functions_object?: {
    user?: Record<string, unknown>;
  };
  parse_template: (
    config: { target_file: TFile; run_mode: number },
    content: string,
  ) => Promise<string>;
}

/**
 * Templater Integration Service
 *
 * Provides type-safe integration with the Templater community plugin
 * for processing templates with Linear issue data.
 */
export class TemplaterIntegration {
  /** Cached Templater plugin reference (if available) */
  private templaterPluginId = "templater-obsidian";

  constructor(private app: App) {}

  /**
   * Check if Templater plugin is installed and enabled
   *
   * @returns True if Templater is available
   */
  isTemplaterAvailable() {
    const plugins = this.app.plugins?.plugins;
    const templater = plugins?.[this.templaterPluginId];

    return !!(
      templater &&
      "templater" in templater &&
      this.app.plugins?.enabledPlugins?.has(this.templaterPluginId)
    );
  }

  /**
   * Process a template file with custom Linear context
   *
   * This method:
   * 1. Validates Templater is available
   * 2. Reads the template file
   * 3. Injects Linear data into Templater's context as tp.user.linear
   * 4. Processes the template through Templater
   * 5. Writes the result to the output path
   * 6. Restores original context
   *
   * @param templatePath - Path to template file (e.g., "templates/engineering/01-prd.md")
   * @param outputPath - Path where processed file should be created
   * @param context - Linear issue data to pass to template
   * @throws Error if Templater not available or template processing fails
   */
  async processTemplate(
    templatePath: string,
    outputPath: string,
    context: PreparedIssueData,
  ) {
    // Ensure Templater is available
    if (!this.isTemplaterAvailable()) {
      throw new Error(
        "Templater plugin is not available. Please install and enable Templater.",
      );
    }

    // Get template file using modern API
    const templateFile = this.app.vault.getFileByPath(templatePath);
    if (!templateFile) {
      throw new Error(`Template file not found: ${templatePath}`);
    }

    // Read template content
    const templateContent = await this.app.vault.read(templateFile);

    // Get Templater API via module augmentation
    const plugins = this.app.plugins?.plugins;
    const templaterPlugin = plugins?.[this.templaterPluginId];
    if (!templaterPlugin || !("templater" in templaterPlugin)) {
      throw new Error("Templater API not accessible");
    }

    const templaterAPI = templaterPlugin.templater as TemplaterAPI;

    // Store original user context to restore later
    const originalContext = templaterAPI.current_functions_object?.user;

    try {
      // Initialize current_functions_object if it doesn't exist
      if (!templaterAPI.current_functions_object) {
        templaterAPI.current_functions_object = {};
      }

      // Inject Linear data as tp.user.linear
      // This makes it accessible in templates as <% tp.user.linear.title %>
      templaterAPI.current_functions_object.user = {
        ...(originalContext || {}),
        linear: context,
      };

      // Process template through Templater
      // run_mode: 4 = create new file mode
      const processedContent: string = await templaterAPI.parse_template(
        {
          target_file: templateFile,
          run_mode: 4,
        },
        templateContent,
      );

      // Write processed content to output path
      const existingFile = this.app.vault.getFileByPath(outputPath);
      if (existingFile) {
        // File exists, modify it
        await this.app.vault.modify(existingFile, processedContent);
      } else {
        // File doesn't exist, create it
        // First ensure parent directories exist
        const parentPath = outputPath.substring(0, outputPath.lastIndexOf("/"));
        if (parentPath) {
          const parentFolder = this.app.vault.getFolderByPath(parentPath);
          if (!parentFolder) {
            await this.createParentDirectories(parentPath);
          }
        }

        await this.app.vault.create(outputPath, processedContent);
      }
    } finally {
      // Always restore original context, even if processing failed
      if (
        templaterAPI.current_functions_object &&
        originalContext !== undefined
      ) {
        templaterAPI.current_functions_object.user = originalContext;
      }
    }
  }

  /**
   * Create parent directories recursively
   *
   * @param path - Directory path to create
   */
  private async createParentDirectories(path: string) {
    const parts = path.split("/");
    let currentPath = "";

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;

      // Check if folder exists using modern API
      const existing = this.app.vault.getFolderByPath(currentPath);
      if (!existing) {
        await this.app.vault.createFolder(currentPath);
      }
    }
  }

  /**
   * Show user-friendly error message with setup instructions
   *
   * Displays a notice with step-by-step instructions for installing
   * and enabling the Templater plugin.
   */
  showTemplaterRequiredNotice() {
    const message = `⚠️ Templater Plugin Required

Linear Sync requires the Templater plugin to process templates.

Steps to fix:
1. Open Settings → Community Plugins
2. Browse and install "Templater"
3. Enable the Templater plugin
4. Reload Linear Sync plugin`;

    new Notice(message, 15000);

    console.error(
      "[Linear Sync] Templater plugin is required but not installed",
    );
  }

  /**
   * Validate that Templater is available, show error if not
   *
   * Convenience method that checks Templater availability and shows
   * a user-friendly error message if it's missing.
   *
   * @returns True if Templater is available
   * @throws Error if Templater is not available
   */
  requireTemplater() {
    if (!this.isTemplaterAvailable()) {
      this.showTemplaterRequiredNotice();
      throw new Error("Templater plugin is required but not installed");
    }
    return true;
  }
}
