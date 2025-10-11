/**
 * Issue File Generator
 *
 * Generates vault files for Linear issues using templates.
 * Composes metadata building, template data preparation, and file generation.
 */

import type { App } from "obsidian";
import type { Issue } from "../../types/linear";
import type { TeamConfig, SyncFieldConfig } from "../../config/settings";
import type { VaultAdapter } from "../../adapters/obsidian/vault-adapter";
import { IssueMetadataBuilder } from "./issue-metadata-builder";
import { TemplateDataBuilder } from "./template-data-builder";
import { TemplateResolver } from "./progressive-template-resolver";
import { TemplaterIntegration } from "../../utils/templater-integration";
import { TemplaterNotAvailableError } from "../../utils/error-handling";

/**
 * Issue File Generator
 *
 * High-level service that orchestrates file generation for Linear issues.
 * Uses metadata builder, template data builder, and template resolver.
 */
export class IssueFileGenerator {
  private metadataBuilder: IssueMetadataBuilder;
  private templateDataBuilder: TemplateDataBuilder;
  private templateResolver: TemplateResolver;
  private templater: TemplaterIntegration;

  constructor(
    private app: App,
    private vault: VaultAdapter,
  ) {
    this.metadataBuilder = new IssueMetadataBuilder();
    this.templateDataBuilder = new TemplateDataBuilder();
    this.templateResolver = new TemplateResolver();
    this.templater = new TemplaterIntegration(app);
  }

  /**
   * Generate files for an issue
   *
   * @param issue - Linear issue
   * @param teamConfig - Team configuration
   * @param directoryPath - Directory path where files should be created
   * @param syncFields - Field configuration for metadata
   */
  async generateFilesForIssue(
    issue: Issue,
    teamConfig: TeamConfig,
    directoryPath: string,
    syncFields: SyncFieldConfig,
  ) {
    // Get current state
    const state = issue.state ? await issue.state : null;
    if (!state) {
      throw new Error(`Issue ${issue.identifier} has no state`);
    }

    // Find state config
    const stateConfig = teamConfig.stateConfigs.find(
      (s) => s.stateId === state.id,
    );
    if (!stateConfig) {
      throw new Error(`State config not found for state: ${state.name}`);
    }

    // Build metadata
    const metadata = await this.metadataBuilder.buildMetadata(
      issue,
      syncFields,
      teamConfig.teamId,
      teamConfig.teamName,
    );

    // Resolve template files for this state
    const templateFiles = this.templateResolver.resolveTemplatesForState(
      teamConfig,
      state.id,
    );

    // If no templates configured, create simple markdown file with metadata
    if (templateFiles.length === 0) {
      const outputPath = `${directoryPath}/${issue.identifier}.md`;

      // Create simple file with title and metadata
      const content = `# ${issue.title}\n\n${issue.description || ""}`;

      // Write file if it doesn't exist
      if (!this.vault.exists(outputPath)) {
        await this.vault.write(outputPath, content);
      }

      // Update frontmatter with metadata
      await this.vault.updateFrontmatter(outputPath, metadata);
      return;
    }

    // Check Templater availability if templates are configured
    if (!this.templater.isTemplaterAvailable()) {
      throw new TemplaterNotAvailableError();
    }

    // Build template data
    const templateData = await this.templateDataBuilder.prepareIssueData(
      issue,
      stateConfig,
      directoryPath,
      teamConfig.teamName,
      teamConfig.teamKey,
    );

    // Process each template file
    for (const templateFile of templateFiles) {
      // Extract filename from template path (use same name for output)
      const templateFileName = templateFile.split("/").pop() || "issue.md";
      const outputPath = `${directoryPath}/${templateFileName}`;

      // Skip if file already exists
      if (this.vault.exists(outputPath)) {
        // Update frontmatter only
        await this.vault.updateFrontmatter(outputPath, metadata);
        continue;
      }

      // Process template with Templater
      await this.templater.processTemplate(
        templateFile,
        outputPath,
        templateData,
      );

      // Update frontmatter with metadata
      await this.vault.updateFrontmatter(outputPath, metadata);
    }
  }

  /**
   * Update metadata in existing files
   *
   * @param directoryPath - Issue directory path
   * @param issue - Linear issue
   * @param teamConfig - Team configuration
   * @param syncFields - Field configuration for metadata
   */
  async updateFilesMetadata(
    directoryPath: string,
    issue: Issue,
    teamConfig: TeamConfig,
    syncFields: SyncFieldConfig,
  ) {
    // Build updated metadata
    const metadata = await this.metadataBuilder.buildMetadata(
      issue,
      syncFields,
      teamConfig.teamId,
      teamConfig.teamName,
    );

    // Update metadata in all files
    const files = this.vault.getFilesInFolder(directoryPath);
    for (const file of files) {
      await this.vault.updateFrontmatter(file.path, metadata);
    }
  }

  /**
   * Validate that templates exist for a state (if configured)
   *
   * @param teamConfig - Team configuration
   * @param stateId - State ID
   * @returns Error message if templates are configured but don't exist, null otherwise
   */
  validateTemplates(teamConfig: TeamConfig, stateId: string) {
    return this.templateResolver.validateTemplates(
      teamConfig,
      stateId,
      (templatePath) => this.vault.exists(templatePath),
    );
  }

  /**
   * Check if Templater is available
   *
   * @returns True if Templater plugin is installed and enabled
   */
  isTemplaterAvailable() {
    return this.templater.isTemplaterAvailable();
  }
}
