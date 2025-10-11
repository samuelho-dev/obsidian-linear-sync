/**
 * Template Resolver
 *
 * Resolves which template files should be used for a given workflow state.
 * Each state can have multiple template files.
 */

import type { TeamConfig } from "../../config/settings";

/**
 * Template Resolver
 *
 * Pure domain logic for determining which templates to use for a state.
 */
export class TemplateResolver {
  /**
   * Resolve template files for a specific state ID
   *
   * @param teamConfig - Team configuration
   * @param stateId - State ID
   * @returns Array of template file paths (empty if no templates configured or state not found)
   */
  resolveTemplatesForState(teamConfig: TeamConfig, stateId: string): string[] {
    const stateConfig = teamConfig.stateConfigs.find(
      (s) => s.stateId === stateId,
    );
    if (!stateConfig) {
      return [];
    }

    return stateConfig.templateFiles || [];
  }

  /**
   * Validate that templates exist for a state (if configured)
   *
   * @param teamConfig - Team configuration
   * @param stateId - State ID
   * @param existsCheck - Function to check if template file exists
   * @returns Error message if templates are configured but don't exist, null otherwise
   */
  validateTemplates(
    teamConfig: TeamConfig,
    stateId: string,
    existsCheck: (templatePath: string) => boolean,
  ): string | null {
    const stateConfig = teamConfig.stateConfigs.find(
      (s) => s.stateId === stateId,
    );
    if (!stateConfig) {
      return "State not found";
    }

    // No templates configured is valid
    if (!stateConfig.templateFiles || stateConfig.templateFiles.length === 0) {
      return null;
    }

    // Check if all configured templates exist
    const missingTemplates = stateConfig.templateFiles.filter(
      (templatePath) => !existsCheck(templatePath),
    );

    if (missingTemplates.length > 0) {
      return `Template files not found: ${missingTemplates.join(", ")}`;
    }

    return null;
  }

  /**
   * Check if a state has templates configured
   *
   * @param teamConfig - Team configuration
   * @param stateId - State ID
   * @returns True if at least one template is configured
   */
  hasTemplates(teamConfig: TeamConfig, stateId: string): boolean {
    const templates = this.resolveTemplatesForState(teamConfig, stateId);
    return templates.length > 0;
  }
}
