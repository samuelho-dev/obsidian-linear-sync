/**
 * Team Settings Tab - Per-team configuration UI
 *
 * Provides detailed configuration interface for a single team including:
 * - Base directory and template directory settings
 * - Per-state directory mappings
 * - Per-state template file selection
 * - Template progression preview
 */

import type { App } from 'obsidian';
import { Modal, Notice, Setting, TextComponent, TFolder } from 'obsidian';
import type LinearSyncPlugin from '../main';
import type { TeamConfig, StateConfig } from '../config/settings';

/**
 * HTMLElement with drag offset for drag-and-drop calculations
 */
interface DraggableElement extends HTMLElement {
  offset: number;
}

/**
 * Team Settings Modal
 *
 * Modal for configuring a single team's settings.
 * Uses auto-save pattern - all changes are saved immediately.
 */
export class TeamSettingsModal extends Modal {
  private teamConfig: TeamConfig;

  // Auto-save debounce timer
  private saveTimeout?: number;

  // Track which state cards are expanded (Phase 2)
  private expandedStates = new Set<string>();

  constructor(app: App, private plugin: LinearSyncPlugin, teamId: string) {
    super(app);

    // Load team config (or throw if not found)
    const config = this.plugin.settings.teamConfigs[teamId];
    if (!config) {
      throw new Error(`Team config not found for ID: ${teamId}`);
    }

    // Work directly with the config (auto-save pattern)
    this.teamConfig = config;

    // Initialize expandedStates with all enabled states (Phase 2)
    this.teamConfig.stateConfigs.forEach((state) => {
      if (state.isEnabled) {
        this.expandedStates.add(state.stateId);
      }
    });
  }

  /**
   * Save settings with optional debounce
   * @param debounce - If true, waits 500ms before saving (for text inputs)
   */
  private async saveSettings(debounce = false) {
    // Clear any existing timeout
    if (this.saveTimeout !== undefined) {
      window.clearTimeout(this.saveTimeout);
      delete this.saveTimeout;
    }

    if (debounce) {
      // Debounced save for text inputs
      this.saveTimeout = window.setTimeout(async () => {
        await this.performSave();
      }, 500);
    } else {
      // Immediate save for toggles, Enter key, blur
      await this.performSave();
    }
  }

  /**
   * Perform the actual save operation with error handling
   */
  private async performSave() {
    try {
      await this.plugin.saveSettings();
      // Optional: Could add subtle feedback here
      // new Notice("✓ Settings saved", 1000);
    } catch (error) {
      new Notice(`❌ Failed to save settings: ${String(error)}`);
      console.error('[Linear Sync] Settings save error:', error);
    }
  }

  onOpen() {
    const { contentEl, titleEl } = this;

    titleEl.setText(`Team Settings: ${this.teamConfig.teamName}`);
    contentEl.addClass('linear-sync-team-settings');

    this.render();
  }

  onClose() {
    const { contentEl } = this;

    // Clear any pending save timeout
    if (this.saveTimeout !== undefined) {
      window.clearTimeout(this.saveTimeout);
      delete this.saveTimeout;
    }

    contentEl.empty();
  }

  /**
   * Render the settings UI
   */
  private render() {
    const { contentEl } = this;
    contentEl.empty();

    // Team info section
    this.renderTeamInfo(contentEl);

    // Directory configuration
    this.renderDirectoryConfig(contentEl);

    // State configurations
    this.renderStateConfigs(contentEl);
  }

  /**
   * Render team information section
   */
  private renderTeamInfo(container: HTMLElement) {
    const section = container.createDiv({ cls: 'team-settings-section' });
    section.createEl('h3', { text: 'Team Information' });

    new Setting(section)
      .setName('Team Name')
      .setDesc('Name of the Linear team')
      .addText((text) => {
        text.setValue(this.teamConfig.teamName);
        text.setDisabled(true);
      });

    new Setting(section)
      .setName('Team Key')
      .setDesc('Issue prefix (e.g., ENG, DESIGN)')
      .addText((text) => {
        text.setValue(this.teamConfig.teamKey);
        text.setDisabled(true);
      });

    new Setting(section)
      .setName('Team ID')
      .setDesc('Linear team identifier')
      .addText((text) => {
        text.setValue(this.teamConfig.teamId);
        text.setDisabled(true);
      });

    new Setting(section)
      .setName('Enabled')
      .setDesc('Enable sync for this team')
      .addToggle((toggle) => {
        toggle.setValue(this.teamConfig.enabled).onChange(async (value) => {
          this.teamConfig.enabled = value;
          await this.plugin.saveSettings();
        });
      });
  }

  /**
   * Render directory structure preview
   */
  private renderDirectoryPreview(container: HTMLElement) {
    const previewEl = container.createDiv({ cls: 'directory-preview' });
    previewEl.createEl('div', {
      text: 'Preview of directory structure:',
      cls: 'directory-preview-header',
    });

    const previewBox = previewEl.createDiv({ cls: 'directory-preview-box' });

    // Base directory
    const baseDir = this.teamConfig.baseDirectory || '(not set)';
    previewBox.createEl('div', { text: `${baseDir}/`, cls: 'preview-base' });

    // State subdirectories (only show states with useSubdirectory enabled)
    // Sort alphabetically by directory path (like a real file system)
    const sortedStates = [...this.teamConfig.stateConfigs]
      .filter((state) => state.useSubdirectory && state.directoryPath)
      .sort((a, b) => {
        const pathA = a.directoryPath || '';
        const pathB = b.directoryPath || '';
        return pathA.localeCompare(pathB);
      });

    sortedStates.forEach((state) => {
      const templateCount = state.templateFiles?.length || 0;
      const templateIndicator =
        templateCount > 0 ? ` (${templateCount} templates)` : '';
      previewBox.createEl('div', {
        text: `├── ${state.directoryPath}/    (${state.stateName})${templateIndicator}`,
        cls: 'preview-subdir',
      });
    });
  }

  /**
   * Render directory configuration section
   */
  private renderDirectoryConfig(container: HTMLElement) {
    const section = container.createDiv({ cls: 'team-settings-section' });
    section.createEl('h3', { text: 'Directory Structure' });

    section.createEl('p', {
      cls: 'setting-item-description',
      text: 'Configure the root folder where all Linear issues for this team will be synced. The preview below shows how subdirectories will be organized.',
    });

    // Base directory
    new Setting(section)
      .setName('Base Directory')
      .setDesc(
        'Root folder where all Linear issues for this team are synced (autocomplete enabled)',
      )
      .addText((text) => {
        text
          .setPlaceholder('kanban/team-name')
          .setValue(this.teamConfig.baseDirectory)
          .onChange((value) => {
            this.teamConfig.baseDirectory = value;
            // Debounced save (waits 500ms after user stops typing)
            this.saveSettings(true);
          });

        // Enter key: save immediately and update preview
        text.inputEl.addEventListener('keydown', async (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            await this.saveSettings();
            this.render(); // Update preview
          }
        });

        // Blur: save immediately and update preview
        text.inputEl.addEventListener('blur', async () => {
          await this.saveSettings();
          this.render(); // Update preview
        });
      });

    // Directory preview
    this.renderDirectoryPreview(section);
  }

  /**
   * Render state configurations section (Phase 2: Unified card list)
   */
  private renderStateConfigs(container: HTMLElement) {
    const section = container.createDiv({ cls: 'team-settings-section' });
    section.createEl('h3', { text: 'Workflow States & Templates' });

    section.createEl('p', {
      cls: 'setting-item-description',
      text: 'Toggle states to enable/disable sync. Drag cards to reorder. Enabled states will generate documentation from templates.',
    });

    // Sort states by displayOrder (Phase 2: user's custom order)
    const sortedStates = [...this.teamConfig.stateConfigs].sort(
      (a, b) => a.displayOrder - b.displayOrder,
    );

    // Render ALL states as collapsible cards (Phase 2)
    sortedStates.forEach((stateConfig) => {
      this.renderStateCard(section, stateConfig);
    });
  }

  /**
   * Render unified state card with toggle and collapsible fields (Phase 2)
   * With drag-and-drop support (Phase 3)
   */
  private renderStateCard(container: HTMLElement, stateConfig: StateConfig) {
    const card = container.createDiv({ cls: 'state-config-card' });
    const isExpanded = this.expandedStates.has(stateConfig.stateId);
    const isEnabled = stateConfig.isEnabled;

    // Make card draggable (Phase 3)
    card.setAttribute('draggable', 'true');
    card.setAttribute('data-state-id', stateConfig.stateId);

    // Card header
    const header = card.createDiv({ cls: 'state-card-header state-card-header-clickable' });

    // Left side: drag handle + color dot + title
    const headerLeft = header.createDiv({ cls: 'state-card-header-left' });

    // Drag handle (Phase 3)
    const dragHandle = headerLeft.createDiv({ cls: 'state-drag-handle drag-handle-grabbable' });
    dragHandle.setText('⋮⋮'); // Vertical ellipsis for drag handle

    // Color dot
    const colorDot = headerLeft.createDiv({ cls: 'state-color-dot' });
    colorDot.style.setProperty('--state-color', stateConfig.stateColor);

    // Title
    const title = headerLeft.createEl('h5', {
      text: stateConfig.stateName,
      cls: 'state-card-title',
    });

    // Right side: enable/disable toggle
    const headerRight = header.createDiv({ cls: 'state-card-header-right' });

    let toggleEl: HTMLElement | null = null;
    const toggle = new Setting(headerRight)
      .setName('')
      .addToggle((toggleComponent) => {
        toggleEl = toggleComponent.toggleEl;
        toggleComponent.setValue(isEnabled).onChange(async (value) => {
          // Toggle enable/disable
          stateConfig.isEnabled = value;

          // Update expanded state
          if (value) {
            this.expandedStates.add(stateConfig.stateId);
          } else {
            this.expandedStates.delete(stateConfig.stateId);
          }

          await this.saveSettings();
          this.render(); // Re-render to show/hide fields
        });
      });

    // Make header clickable to toggle expansion (only if enabled)
    header.addEventListener('click', (e) => {
      // Don't toggle if clicking on the toggle or drag handle
      if (
        toggleEl &&
        (e.target === toggleEl || toggleEl.contains(e.target as Node))
      ) {
        return;
      }
      if (e.target === dragHandle || dragHandle.contains(e.target as Node)) {
        return;
      }

      if (isEnabled) {
        if (isExpanded) {
          this.expandedStates.delete(stateConfig.stateId);
        } else {
          this.expandedStates.add(stateConfig.stateId);
        }
        this.render(); // Re-render to show/hide fields
      }
    });

    // Drag-and-drop event handlers (Phase 3)
    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      card.classList.add('dragging-active');
      e.dataTransfer!.effectAllowed = 'move';
      e.dataTransfer!.setData('text/plain', stateConfig.stateId);
    });

    card.addEventListener('dragend', (e) => {
      card.classList.remove('dragging');
      card.classList.remove('dragging-active');
    });

    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      const draggingCard = container.querySelector('.dragging');
      if (!draggingCard || draggingCard === card) return;

      // Get card position relative to mouse
      const afterElement = this.getDragAfterElement(container, e.clientY);

      if (afterElement == null) {
        container.appendChild(draggingCard);
      } else {
        container.insertBefore(draggingCard, afterElement);
      }
    });

    card.addEventListener('drop', async (e) => {
      e.preventDefault();

      // Update displayOrder based on new positions
      await this.updateDisplayOrder(container);
    });

    // Only show fields if enabled AND expanded
    if (isEnabled && isExpanded) {
      const fields = card.createDiv({ cls: 'state-card-fields' });

      // Kanban column
      new Setting(fields)
        .setName('Kanban Column')
        .setDesc('Column name in TRACKER.md kanban board')
        .setClass('state-card-field')
        .addText((text) => {
          text
            .setPlaceholder(stateConfig.stateName)
            .setValue(stateConfig.kanbanColumn)
            .onChange((value) => {
              stateConfig.kanbanColumn = value;
              this.saveSettings(true); // Debounced
            });

          text.inputEl.addEventListener('blur', async () => {
            await this.saveSettings(); // Immediate
          });
        });

      // Use subdirectory toggle
      new Setting(fields)
        .setName('Use subdirectory')
        .setDesc("Create a subdirectory for this state's issues")
        .setClass('state-card-field')
        .addToggle((toggle) => {
          toggle
            .setValue(stateConfig.useSubdirectory)
            .onChange(async (value) => {
              stateConfig.useSubdirectory = value;
              await this.saveSettings();
              this.render(); // Re-render to show/hide directory path
            });
        });

      // Directory path (if subdirectory enabled)
      if (stateConfig.useSubdirectory) {
        const dirSetting = new Setting(fields)
          .setName('Directory path')
          .setDesc('Subdirectory path relative to base directory')
          .setClass('state-card-field')
          .addText((text) => {
            text
              .setPlaceholder('in-progress')
              .setValue(stateConfig.directoryPath || '')
              .onChange((value) => {
                const normalized = this.normalizeSubdirectoryPath(value);
                stateConfig.directoryPath = normalized || null;
                this.saveSettings(true); // Debounced
                this.updateDirectoryPathPreview(
                  dirSetting.descEl,
                  stateConfig.directoryPath,
                );
              });

            text.inputEl.addEventListener('blur', async () => {
              await this.saveSettings(); // Immediate
              this.render();
            });
          });

        this.updateDirectoryPathPreview(
          dirSetting.descEl,
          stateConfig.directoryPath,
        );
      }

      // Template files section
      this.renderTemplateFilesSection(fields, stateConfig);
    }
  }

  /**
   * Get element after which dragged card should be inserted (Phase 3)
   */
  private getDragAfterElement(container: HTMLElement, y: number): DraggableElement | null {
    const draggableElements = Array.from(
      container.querySelectorAll('.state-config-card:not(.dragging)'),
    ) as HTMLElement[];

    return draggableElements.reduce<DraggableElement | null>((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;

      if (offset < 0 && (!closest || offset > closest.offset)) {
        return Object.assign(child, { offset }) as DraggableElement;
      } else {
        return closest;
      }
    }, null);
  }

  /**
   * Update displayOrder based on current card positions (Phase 3)
   */
  private async updateDisplayOrder(container: HTMLElement) {
    const cards = Array.from(container.querySelectorAll('.state-config-card'));

    // Update displayOrder for each state based on current position
    cards.forEach((card, index) => {
      const stateId = card.getAttribute('data-state-id');
      if (!stateId) return;

      const stateConfig = this.teamConfig.stateConfigs.find(
        (s) => s.stateId === stateId,
      );
      if (stateConfig) {
        stateConfig.displayOrder = index;
      }
    });

    // Save and re-render
    await this.saveSettings();
    this.render();
  }

  /**
   * Render template files list with add/remove functionality
   */
  private renderTemplateFilesSection(
    container: HTMLElement,
    stateConfig: StateConfig,
  ) {
    const section = container.createDiv({ cls: 'template-files-section' });

    // Header with add button
    const headerSetting = new Setting(section)
      .setName('Template Files')
      .setDesc('Templates to generate when issue enters this state')
      .setClass('state-card-field');

    headerSetting.addButton((button) => {
      button
        .setButtonText('Add Template')
        .setTooltip('Add a new template file')
        .onClick(async () => {
          // Add empty template to array
          if (!stateConfig.templateFiles) {
            stateConfig.templateFiles = [];
          }
          stateConfig.templateFiles.push('');
          await this.saveSettings(); // Immediate
          this.render(); // Re-render to show new input
        });
    });

    // Template file list
    const templateList = section.createDiv({ cls: 'template-file-list' });

    if (!stateConfig.templateFiles || stateConfig.templateFiles.length === 0) {
      templateList.createEl('div', {
        text: "No templates configured. Click 'Add Template' to get started.",
        cls: 'template-file-empty',
      });
    } else {
      stateConfig.templateFiles.forEach((templatePath, index) => {
        const itemContainer = templateList.createDiv({
          cls: 'template-file-item',
        });

        // Template input
        const inputEl = itemContainer.createEl('input', {
          type: 'text',
          placeholder: 'templates/issue-template.md',
          value: templatePath,
          cls: 'template-file-input',
        });

        // Input change handler
        inputEl.addEventListener('input', () => {
          stateConfig.templateFiles[index] = inputEl.value;
          this.saveSettings(true); // Debounced
        });

        // Enter key: save immediately
        inputEl.addEventListener('keydown', async (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            await this.saveSettings(); // Immediate
          }
        });

        // Blur: save immediately
        inputEl.addEventListener('blur', async () => {
          await this.saveSettings(); // Immediate
        });

        // Remove button
        const removeBtn = itemContainer.createEl('button', {
          text: '×',
          cls: 'template-file-remove',
        });

        removeBtn.addEventListener('click', async () => {
          stateConfig.templateFiles.splice(index, 1);
          await this.saveSettings(); // Immediate
          this.render(); // Re-render list
        });
      });
    }
  }

  /**
   * Normalize subdirectory path to prevent duplication
   * If user types "kanban/planning" and base is "kanban", returns "planning"
   */
  private normalizeSubdirectoryPath(path: string) {
    if (!path) return '';

    const baseDir = this.teamConfig.baseDirectory;
    if (!baseDir) return path;

    // Remove leading/trailing slashes
    const normalized = path.trim().replace(/^\/+|\/+$/g, '');
    const base = baseDir.trim().replace(/^\/+|\/+$/g, '');

    // If path starts with base directory, remove it
    if (normalized.startsWith(base + '/')) {
      return normalized.substring(base.length + 1);
    }

    return normalized;
  }

  /**
   * Update inline directory path preview
   */
  private updateDirectoryPathPreview(
    descEl: HTMLElement,
    directoryPath: string | null,
  ) {
    const baseDir = this.teamConfig.baseDirectory || '(base not set)';

    if (directoryPath) {
      descEl.setText(`Full path: ${baseDir}/${directoryPath}`);
    } else {
      descEl.setText('(no subdirectory - files will be in base directory)');
    }
  }

  /**
   * Validate team configuration
   */
  private validateConfig() {
    const errors: string[] = [];

    if (!this.teamConfig.baseDirectory) {
      errors.push('Base directory is required');
    }

    // Validate state configs
    this.teamConfig.stateConfigs.forEach((stateConfig, index) => {
      if (!stateConfig.stateName) {
        errors.push(`State ${index}: Name is required`);
      }
      if (!stateConfig.kanbanColumn) {
        errors.push(`State ${index}: Kanban column is required`);
      }

      // Validate template files exist if specified
      if (stateConfig.templateFiles && stateConfig.templateFiles.length > 0) {
        stateConfig.templateFiles.forEach((templateFile) => {
          const file = this.app.vault.getFileByPath(templateFile);
          if (!file) {
            errors.push(
              `State "${stateConfig.stateName}": Template file not found: ${templateFile}`,
            );
          }
        });
      }
    });

    return errors;
  }
}
