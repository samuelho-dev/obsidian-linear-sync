/**
 * Error Handling - Custom errors and error handling utilities
 *
 * Provides:
 * - Custom error types for template operations
 * - User-friendly error messages
 * - Validation utilities
 */

import { Notice } from "obsidian";
import type { VaultAdapter } from "../adapters/obsidian/vault-adapter";

/**
 * Template Error
 *
 * Thrown when template processing fails
 */
export class TemplateError extends Error {
  constructor(
    message: string,
    public templatePath: string,
    public cause?: Error,
  ) {
    super(message);
    this.name = "TemplateError";
  }
}

/**
 * Templater Not Available Error
 *
 * Thrown when Templater plugin is required but not installed
 */
export class TemplaterNotAvailableError extends Error {
  constructor() {
    super("Templater plugin is not installed or not enabled");
    this.name = "TemplaterNotAvailableError";
  }
}

/**
 * Template File Not Found Error
 *
 * Thrown when template file doesn't exist
 */
export class TemplateFileNotFoundError extends Error {
  constructor(public filePath: string) {
    super(`Template file not found: ${filePath}`);
    this.name = "TemplateFileNotFoundError";
  }
}

/**
 * Error Handler
 *
 * Provides centralized error handling for template operations
 */
export class ErrorHandler {
  /**
   * Handle template generation errors gracefully
   *
   * @param error - Error that occurred
   * @param context - Context description for the error
   */
  static handleTemplateError(error: unknown, context: string) {
    console.error(`[Linear Sync] ${context}:`, error);

    if (error instanceof TemplaterNotAvailableError) {
      new Notice(
        "⚠️ Templater Required\n\nLinear Sync requires Templater plugin for template processing.\nInstall from Settings → Community Plugins → Browse",
        10000,
      );
      return;
    }

    if (error instanceof TemplateFileNotFoundError) {
      new Notice(
        `❌ Template File Not Found\n\n${error.filePath}\n\nCheck template configuration for this state in team settings.`,
        8000,
      );
      return;
    }

    if (error instanceof TemplateError) {
      new Notice(
        `❌ Template Error\n\nFailed to process: ${error.templatePath}\n\nCheck console for details.`,
        8000,
      );
      return;
    }

    new Notice(`❌ Error: ${String(error)}\n\nContext: ${context}`, 6000);
  }

  /**
   * Validate template file exists
   *
   * @param vault - Vault adapter
   * @param templatePath - Template file path
   * @returns True if template exists
   * @throws TemplateFileNotFoundError if template doesn't exist
   */
  static validateTemplateFile(vault: VaultAdapter, templatePath: string) {
    if (!vault.exists(templatePath)) {
      console.error(`[Linear Sync] Template not found: ${templatePath}`);
      throw new TemplateFileNotFoundError(templatePath);
    }

    return true;
  }

  /**
   * Handle missing template file with user-friendly message
   *
   * @param teamName - Team name
   * @param stateName - State name
   * @param templateFile - Expected template file path
   */
  static handleMissingTemplateFile(
    teamName: string,
    stateName: string,
    templateFile: string,
  ) {
    const message = `⚠️ Template File Not Found

Team: ${teamName}
State: ${stateName}
Expected: ${templateFile}

Please:
1. Check that template file exists in vault
2. Update template path in team settings
3. Or remove template from state configuration`;

    new Notice(message, 10000);

    console.error("[Linear Sync] Missing template file:", {
      teamName,
      stateName,
      templateFile,
    });
  }

  /**
   * Log template operation for debugging
   *
   * @param operation - Operation description
   * @param details - Additional details
   */
  static logTemplateOperation(
    operation: string,
    details?: Record<string, unknown>,
  ) {
    if (details) {
      console.log(`[Linear Sync Template] ${operation}:`, details);
    } else {
      console.log(`[Linear Sync Template] ${operation}`);
    }
  }

  /**
   * Handle template validation errors
   *
   * @param errors - Array of validation error messages
   */
  static handleValidationErrors(errors: string[]) {
    if (errors.length === 0) {
      return;
    }

    const message = `❌ Template Validation Failed

Found ${errors.length} error(s):

${errors.slice(0, 3).join("\n")}
${errors.length > 3 ? `\n...and ${errors.length - 3} more` : ""}

Check console for full details.`;

    new Notice(message, 10000);

    console.error("[Linear Sync] Template Validation Errors:", errors);
  }
}
