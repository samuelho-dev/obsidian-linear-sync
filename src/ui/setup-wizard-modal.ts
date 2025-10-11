/**
 * Setup Wizard Modal - 3-step guided setup for first-time users.
 *
 * Guides users through:
 * 1. API key connection and validation
 * 2. Team selection from available Linear teams
 * 3. Kanban board configuration
 *
 * Features:
 * - Real-time API key validation
 * - Automatic workflow state configuration
 * - Keyboard-accessible team selection
 * - Auto-appends .md extension to custom paths
 * - Race condition protection on async operations
 *
 * @example
 * ```typescript
 * const wizard = new SetupWizardModal(app, plugin);
 * wizard.open();
 * ```
 */

import type { App } from "obsidian";
import { Modal, Notice, Setting } from "obsidian";
import type LinearSyncPlugin from "../main";
import type { Team, WorkflowState } from "../types/linear";
import type { StateConfig } from "../config/settings";
import { ValidationError, LinearApiError } from "../types/errors";
import { TemplaterIntegration } from "../utils/templater-integration";

type WizardStep = "api-key" | "team-selection" | "kanban-setup";

interface WizardState {
  currentStep: WizardStep;
  apiKey: string;
  selectedTeam: Team | null;
  kanbanPath: string;
  kanbanMode: "auto" | "existing" | "custom";
  isLoading: boolean;
  error: string | null;
}

export class SetupWizardModal extends Modal {
  private state: WizardState = {
    currentStep: "api-key",
    apiKey: "",
    selectedTeam: null,
    kanbanPath: "TRACKER.md",
    kanbanMode: "auto",
    isLoading: false,
    error: null,
  };

  private teams: Team[] = [];

  constructor(
    app: App,
    private plugin: LinearSyncPlugin,
  ) {
    super(app);
  }

  onOpen() {
    const { contentEl, titleEl } = this;

    titleEl.setText("Linear Sync Setup Wizard");
    contentEl.addClass("linear-sync-wizard");

    this.render();
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }

  private render() {
    const { contentEl } = this;
    contentEl.empty();

    // Progress indicator
    this.renderProgressIndicator(contentEl);

    // Current step content
    switch (this.state.currentStep) {
      case "api-key":
        this.renderApiKeyStep(contentEl);
        break;
      case "team-selection":
        this.renderTeamSelectionStep(contentEl);
        break;
      case "kanban-setup":
        this.renderKanbanSetupStep(contentEl);
        break;
    }

    // Error display
    if (this.state.error) {
      const errorEl = contentEl.createDiv({ cls: "wizard-error" });
      errorEl.createEl("p", { text: this.state.error });
    }
  }

  private renderProgressIndicator(container: HTMLElement) {
    const progressContainer = container.createDiv({ cls: "wizard-progress" });

    const steps = [
      { id: "api-key", label: "API Key", number: 1 },
      { id: "team-selection", label: "Team", number: 2 },
      { id: "kanban-setup", label: "Kanban Board", number: 3 },
    ];

    steps.forEach((step) => {
      const stepEl = progressContainer.createDiv({ cls: "wizard-step" });

      if (step.id === this.state.currentStep) {
        stepEl.addClass("active");
      } else {
        // Type guard for wizard step
        const stepId = step.id;
        if (
          stepId === "api-key" ||
          stepId === "team-selection" ||
          stepId === "kanban-setup"
        ) {
          if (this.isStepCompleted(stepId)) {
            stepEl.addClass("completed");
          }
        }
      }

      stepEl.createEl("span", {
        cls: "step-number",
        text: step.number.toString(),
      });
      stepEl.createEl("span", {
        cls: "step-label",
        text: step.label,
      });
    });
  }

  private isStepCompleted(step: WizardStep) {
    switch (step) {
      case "api-key":
        return (
          this.state.apiKey.length > 0 && this.state.currentStep !== "api-key"
        );
      case "team-selection":
        return (
          this.state.selectedTeam !== null &&
          this.state.currentStep === "kanban-setup"
        );
      case "kanban-setup":
        return false;
    }
  }

  private renderApiKeyStep(container: HTMLElement) {
    const content = container.createDiv({ cls: "wizard-step-content" });

    content.createEl("h2", { text: "Step 1: Connect to Linear" });
    content.createEl("p", {
      text: "Enter your Linear API key to get started. You can find this in Linear Settings → API.",
    });

    new Setting(content)
      .setName("Linear API Key")
      .setDesc("Your personal API key from Linear (starts with lin_api_)")
      .addText((text) => {
        text
          .setPlaceholder("lin_api_...")
          .setValue(this.state.apiKey)
          .onChange((value) => {
            this.state.apiKey = value;
            this.state.error = null;
          });
        text.inputEl.type = "password";
        text.inputEl.addClass("wizard-api-key-input");
      });

    const buttonContainer = content.createDiv({ cls: "wizard-buttons" });

    new Setting(buttonContainer).addButton((btn) =>
      btn
        .setButtonText("Test Connection & Continue")
        .setCta()
        .setDisabled(this.state.isLoading)
        .onClick(() => this.testApiKeyAndContinue()),
    );
  }

  private renderTeamSelectionStep(container: HTMLElement) {
    const content = container.createDiv({ cls: "wizard-step-content" });

    content.createEl("h2", { text: "Step 2: Select Your Team" });
    content.createEl("p", {
      text: `Found ${this.teams.length} team${this.teams.length !== 1 ? "s" : ""}. Select the team you want to sync.`,
    });

    if (this.teams.length === 0) {
      content.createEl("p", {
        cls: "wizard-warning",
        text: "No teams found. Please check your API key permissions.",
      });
    }

    const teamList = content.createDiv({ cls: "wizard-team-list" });

    this.teams.forEach((team) => {
      const teamOption = teamList.createDiv({
        cls: "wizard-team-option",
      });

      // Accessibility attributes
      teamOption.setAttribute("role", "button");
      teamOption.setAttribute("tabindex", "0");
      teamOption.setAttribute("aria-label", `Select team ${team.name}`);

      if (this.state.selectedTeam?.id === team.id) {
        teamOption.addClass("selected");
        teamOption.setAttribute("aria-selected", "true");
      }

      // Create team info with type-safe DOM construction (prevents XSS)
      const teamInfo = teamOption.createDiv({ cls: "team-info" });
      teamInfo.createDiv({ cls: "team-name", text: team.name });
      teamInfo.createDiv({ cls: "team-key", text: team.key });

      // Click handler
      const selectTeam = () => {
        this.state.selectedTeam = team;
        this.state.error = null;
        this.render();
      };

      teamOption.addEventListener("click", selectTeam);

      // Keyboard navigation
      teamOption.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectTeam();
        }
      });
    });

    const buttonContainer = content.createDiv({ cls: "wizard-buttons" });

    new Setting(buttonContainer)
      .addButton((btn) =>
        btn.setButtonText("← Back").onClick(() => {
          this.state.currentStep = "api-key";
          this.render();
        }),
      )
      .addButton((btn) =>
        btn
          .setButtonText("Continue")
          .setCta()
          .setDisabled(!this.state.selectedTeam || this.state.isLoading)
          .onClick(() => this.proceedToKanbanSetup()),
      );
  }

  private renderKanbanSetupStep(container: HTMLElement) {
    const content = container.createDiv({ cls: "wizard-step-content" });

    content.createEl("h2", { text: "Step 3: Kanban Board Setup" });
    content.createEl("p", {
      text: "Choose where to create your kanban board. This will be the central hub for tracking issues.",
    });

    // Mode selection
    new Setting(content)
      .setName("Setup Mode")
      .setDesc("How to create your kanban board")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("auto", "Auto-generate in vault root (TRACKER.md)")
          .addOption("custom", "Custom path")
          .setValue(this.state.kanbanMode)
          .onChange((value: string) => {
            // Type guard for kanban mode
            if (value === "auto" || value === "custom") {
              this.state.kanbanMode = value;
              this.state.error = null;
              this.render();
            }
          });
      });

    // Custom path input (only shown if custom mode)
    if (this.state.kanbanMode === "custom") {
      new Setting(content)
        .setName("Kanban Board Path")
        .setDesc("Path to your kanban board file (e.g., Projects/Linear.md)")
        .addText((text) => {
          text
            .setPlaceholder("path/to/kanban.md")
            .setValue(this.state.kanbanPath)
            .onChange((value) => {
              // Auto-append .md extension if missing
              let normalizedPath = value.trim();
              if (normalizedPath && !normalizedPath.endsWith(".md")) {
                normalizedPath += ".md";
              }
              this.state.kanbanPath = normalizedPath;
              this.state.error = null;
            });
        });
    } else {
      // Show what will be created
      const pathPreview = content.createDiv({ cls: "wizard-path-preview" });
      pathPreview.createEl("strong", { text: "Will create: " });
      pathPreview.createEl("code", { text: this.state.kanbanPath });
    }

    // Feature summary
    const summary = content.createDiv({ cls: "wizard-summary" });
    summary.createEl("h3", { text: "Setup Summary" });

    const summaryList = summary.createEl("ul");
    // Create summary items with type-safe DOM construction (prevents XSS)
    const teamItem = summaryList.createEl("li");
    teamItem.appendText("✓ Connected to ");
    teamItem.createEl("strong", { text: this.state.selectedTeam?.name ?? "" });
    summaryList.createEl("li", {
      text: `✓ Kanban board: ${this.state.kanbanPath}`,
    });
    summaryList.createEl("li", { text: "✓ Auto-configure workflow states" });
    summaryList.createEl("li", { text: "✓ Sync immediately after setup" });

    const buttonContainer = content.createDiv({ cls: "wizard-buttons" });

    new Setting(buttonContainer)
      .addButton((btn) =>
        btn.setButtonText("← Back").onClick(() => {
          this.state.currentStep = "team-selection";
          this.render();
        }),
      )
      .addButton((btn) =>
        btn
          .setButtonText("Finish Setup & Sync")
          .setCta()
          .setDisabled(this.state.isLoading)
          .onClick(() => this.finishSetup()),
      );
  }

  private async testApiKeyAndContinue() {
    // Guard against rapid clicks (race condition protection)
    if (this.state.isLoading) return;

    this.state.isLoading = true;
    this.state.error = null;
    this.render();

    try {
      // Validate API key format
      if (!this.state.apiKey.startsWith("lin_api_")) {
        this.state.error = 'API key should start with "lin_api_"';
        this.state.isLoading = false;
        this.render();
        return;
      }

      // Test connection by fetching teams
      this.teams = await this.fetchTeams();

      if (this.teams.length === 0) {
        this.state.error =
          "No teams found. Please check your API key has the correct permissions.";
        this.state.isLoading = false;
        this.render();
        return;
      }

      // Success - move to next step
      this.state.currentStep = "team-selection";
      this.state.isLoading = false;
      this.render();

      new Notice("✓ Connection successful!");
    } catch (error) {
      this.state.error = this.getErrorMessage(error);
      this.state.isLoading = false;
      this.render();
    }
  }

  private async fetchTeams() {
    // Update settings with new API key and reinitialize services
    this.plugin.settings.apiKey = this.state.apiKey;
    this.plugin.initializeServices();

    if (!this.plugin.linearClient) {
      throw new Error("Linear client not initialized");
    }

    // Fetch teams
    return await this.plugin.linearClient.fetchTeams();
  }

  private proceedToKanbanSetup() {
    this.state.currentStep = "kanban-setup";
    this.render();
  }

  private async finishSetup() {
    // Guard against rapid clicks (race condition protection)
    if (this.state.isLoading) return;

    this.state.isLoading = true;
    this.state.error = null;
    this.render();

    try {
      // 0. Validate selected team exists
      if (!this.state.selectedTeam) {
        this.state.error =
          "No team selected. Please go back and select a team.";
        this.state.isLoading = false;
        this.render();
        return;
      }

      // 1. Check Templater plugin availability
      const templater = new TemplaterIntegration(this.app);
      if (!templater.isTemplaterAvailable()) {
        this.state.error =
          "Templater plugin is required but not installed or enabled. Please install and enable Templater from Community Plugins.";
        this.state.isLoading = false;
        this.render();
        new Notice(
          "⚠️ Templater plugin required. Please install and enable it first.",
          10000,
        );
        return;
      }

      // 2. Save API key and team to settings
      this.plugin.settings.apiKey = this.state.apiKey;
      this.plugin.settings.selectedTeamIds = [this.state.selectedTeam.id];

      // Save selected team info to state manager
      this.plugin.settings.stateManager.selectedTeam = {
        id: this.state.selectedTeam.id,
        name: this.state.selectedTeam.name,
        key: this.state.selectedTeam.key,
      };

      await this.plugin.saveSettings();

      // Reinitialize services with new settings
      this.plugin.initializeServices();

      // 3. Auto-configure state mappings
      new Notice("Configuring workflow states...");
      await this.autoConfigureStateMappings();

      // 4. Create kanban board
      new Notice("Creating kanban board...");
      await this.createKanbanBoard();

      // 5. Perform initial sync
      new Notice("Performing initial sync...", 0); // Persistent notice
      await this.plugin.performFullSync();

      // Success!
      new Notice("✓ Setup complete! Linear sync is now active.", 5000);
      this.close();

      // Open settings to show configuration
      this.plugin.openSettings();
    } catch (error) {
      this.state.error = this.getErrorMessage(error);
      this.state.isLoading = false;
      this.render();

      new Notice(`Setup failed: ${this.getErrorMessage(error)}`, 0);
    }
  }

  private async autoConfigureStateMappings() {
    // Validate selected team exists (defensive check)
    if (!this.state.selectedTeam) {
      throw new Error("No team selected");
    }

    // Fetch team configuration with workflow states from Linear
    const selectedTeamId = this.state.selectedTeam.id;

    if (!this.plugin.linearClient) {
      throw new Error("Linear client not initialized");
    }

    const team: Team =
      await this.plugin.linearClient.fetchTeamConfig(selectedTeamId);
    const states = await team.states();

    // Auto-generate mappings from team states
    const mappings: StateConfig[] = states.nodes.map(
      (state: WorkflowState, index: number) => ({
        stateId: state.id,
        stateName: state.name,
        stateType: state.type,
        stateColor: state.color,
        statePosition: index,
        displayOrder: index, // Default to Linear's order
        isEnabled: false, // Disabled by default - user enables in settings
        useSubdirectory: false,
        directoryPath: null,
        templateFiles: [],
        kanbanColumn: state.name,
      }),
    );

    // Create team config and save to settings
    this.plugin.settings.teamConfigs[selectedTeamId] = {
      teamId: selectedTeamId,
      teamName: this.state.selectedTeam.name,
      teamKey: this.state.selectedTeam.key,
      enabled: true,
      baseDirectory: `kanban/${this.state.selectedTeam.name.toLowerCase().replace(/\s+/g, "-")}`,
      stateConfigs: mappings,
    };
    await this.plugin.saveSettings();
  }

  private generateDirectoryPath(stateType: string) {
    const mapping: Record<string, string | null> = {
      backlog: null,
      unstarted: "kanban/01-planning",
      started: "kanban/02-in-progress",
      completed: "kanban/03-done",
      canceled: null,
    };

    return mapping[stateType] ?? `kanban/${stateType}`;
  }

  private async createKanbanBoard() {
    const path = this.state.kanbanPath;

    // Check if file already exists
    const existingFile = this.app.vault.getAbstractFileByPath(path);

    if (existingFile) {
      // File exists, ask user if they want to overwrite
      // For now, we'll just use the existing file
      return;
    }

    // Create kanban board with basic structure
    const content = `# Linear Kanban Board

This kanban board is automatically synced with Linear.

---

`;

    await this.app.vault.create(path, content);
  }

  private getErrorMessage(error: unknown) {
    if (error instanceof ValidationError) {
      return error.message;
    }
    if (error instanceof LinearApiError) {
      if (error.statusCode === 401) {
        return "Invalid API key. Please check your Linear API key.";
      }
      if (error.statusCode === 403) {
        return "Access denied. Your API key may not have the required permissions.";
      }
      return `Linear API error: ${error.message}`;
    }
    return String(error);
  }
}
