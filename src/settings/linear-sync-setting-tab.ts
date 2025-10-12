/**
 * Linear Sync Settings Tab
 *
 * Multi-team configuration UI with per-team settings modals.
 */

import type { App } from "obsidian";
import { PluginSettingTab, Setting, Notice } from "obsidian";
import type { Team } from "../types/linear";
import type { TeamConfig } from "../config/settings";
import { getEnabledTeams } from "../config/settings";
import { TeamSettingsModal } from "./team-settings-tab";
import type LinearSyncPlugin from "../main";

//=============================================================================
// LINEAR SYNC SETTINGS TAB
// =============================================================================

/**
 * Settings tab for Linear Sync plugin configuration
 */
export class LinearSyncSettingTab extends PluginSettingTab {
  plugin: LinearSyncPlugin;
  private teams: Team[] = [];

  constructor(app: App, plugin: LinearSyncPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Linear Sync Settings" });

    // API Key Setting
    new Setting(containerEl)
      .setName("Linear API Key")
      .setDesc("Your Linear API key (get it from Linear settings)")
      .addText((text) =>
        text
          .setPlaceholder("lin_api_...")
          .setValue(this.plugin.settings.apiKey)
          .onChange(async (value: string) => {
            this.plugin.settings.apiKey = value;
            await this.plugin.saveSettings();
          }),
      );

    // Template directory is now configured per-team (removed global setting)

    // Sync Configuration Section
    containerEl.createEl("h3", { text: "Sync Configuration" });

    this.renderSyncMethodSettings(containerEl);
    this.renderSyncDirectionSettings(containerEl);

    // Team Management Section
    containerEl.createEl("h3", { text: "Team Management" });

    void this.renderTeamManagement(containerEl);

    // Actions Section
    containerEl.createEl("h3", { text: "Actions" });

    // Manual Sync Button
    new Setting(containerEl)
      .setName("Manual sync")
      .setDesc("Trigger a manual sync with Linear")
      .addButton((button) =>
        button
          .setButtonText("Sync now")
          .setCta()
          .onClick(async () => {
            await this.plugin.performFullSync();
          }),
      );

    // Clear Cache Button
    new Setting(containerEl)
      .setName("Clear cache")
      .setDesc("Clear the API cache to force fresh data")
      .addButton((button) =>
        button.setButtonText("Clear cache").onClick(() => {
          if (this.plugin.linearClient) {
            this.plugin.linearClient.clearCache();
            new Notice("Cache cleared");
          } else {
            new Notice("Linear client not initialized");
          }
        }),
      );
  }

  /**
   * Render sync method settings (Polling OR Webhook)
   */
  private renderSyncMethodSettings(containerEl: HTMLElement) {
    // Primary choice: Polling or Webhook
    new Setting(containerEl)
      .setName("Sync Method")
      .setDesc("How to receive updates from Linear")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("polling", "Polling - Check periodically")
          .addOption("webhook", "Webhook - Real-time events")
          .setValue(this.plugin.settings.syncMethod)
          .onChange(async (value) => {
            if (value === "polling" || value === "webhook") {
              this.plugin.settings.syncMethod = value;
              await this.plugin.saveSettings();
              this.plugin.setupWebhookProcessor();
              this.display(); // Refresh to show conditional settings
            }
          }),
      );

    // Conditional: Polling settings
    if (this.plugin.settings.syncMethod === "polling") {
      new Setting(containerEl)
        .setName("Polling Interval")
        .setDesc("How often to check for updates (minutes)")
        .addText((text) =>
          text
            .setPlaceholder("5")
            .setValue(
              String(this.plugin.settings.pollingConfig.intervalMinutes),
            )
            .onChange(async (value: string) => {
              const interval = parseInt(value);
              if (!isNaN(interval) && interval >= 1 && interval <= 60) {
                this.plugin.settings.pollingConfig.intervalMinutes = interval;
                await this.plugin.saveSettings();
              }
            }),
        );
    }

    // Conditional: Webhook settings
    if (this.plugin.settings.syncMethod === "webhook") {
      // Check if Local REST API is installed
      const isLocalRestApiInstalled =
        this.app.plugins?.enabledPlugins?.has("obsidian-local-rest-api") ??
        false;

      if (!isLocalRestApiInstalled) {
        // Warning banner
        const warning = containerEl.createDiv({
          cls: "setting-item-description mod-warning",
        });
        warning.createEl('strong', { text: '⚠️ Local REST API plugin required' });
        warning.createEl('br');
        warning.appendText('Webhook sync requires the Local REST API plugin to be installed and enabled.');
        warning.createEl('br');
        warning.createEl('a', {
          text: 'Install Local REST API Plugin',
          href: 'obsidian://show-plugin?id=obsidian-local-rest-api'
        });
      } else {
        // Display webhook URL
        const localRestApiSettings = this.getLocalRestApiSettings();
        const port = localRestApiSettings?.port || 27123;
        const apiKey = localRestApiSettings?.apiKey || "YOUR_API_KEY";
        const webhookUrl = `https://localhost:${port}${this.plugin.settings.webhookConfig.endpointPath}?api=${apiKey}`;

        new Setting(containerEl)
          .setName("Webhook URL")
          .setDesc("Copy this URL to Linear webhook settings")
          .addText((text) => {
            text.setValue(webhookUrl).setDisabled(true);
            text.inputEl.addClass("webhook-url-input-full-width");
          })
          .addButton((btn) =>
            btn.setButtonText("📋 Copy").onClick(() => {
              navigator.clipboard.writeText(webhookUrl);
              new Notice("Webhook URL copied to clipboard");
            }),
          );
      }

      // Linear webhook secret
      new Setting(containerEl)
        .setName("Linear Webhook Secret")
        .setDesc(
          "Optional HMAC secret for signature verification (must match Linear webhook secret)",
        )
        .addText((text) => {
          text.inputEl.type = "password";
          text
            .setPlaceholder("your-linear-webhook-secret")
            .setValue(
              this.plugin.settings.webhookConfig.linearWebhookSecret || "",
            )
            .onChange(async (value) => {
              const trimmed = value.trim();
              if (trimmed) {
                this.plugin.settings.webhookConfig.linearWebhookSecret =
                  trimmed;
              } else {
                delete this.plugin.settings.webhookConfig.linearWebhookSecret;
              }
              await this.plugin.saveSettings();
              this.plugin.setupWebhookProcessor();
            });
        });

      // Webhook setup instructions
      const webhookInfo = containerEl.createDiv({ cls: "setting-item-description webhook-info-box" });
      webhookInfo.createEl('strong', { text: '📡 Webhook Setup Required' });
      webhookInfo.createEl('br');
      webhookInfo.createEl('br');
      webhookInfo.appendText('To receive webhooks from Linear, you need to expose your local Obsidian instance via a public tunnel.');
      webhookInfo.createEl('br');
      webhookInfo.createEl('br');
      webhookInfo.createEl('strong', { text: 'Setup Steps:' });
      webhookInfo.createEl('br');
      webhookInfo.appendText('1. Install a tunnel provider (choose one):');
      webhookInfo.createEl('br');
      webhookInfo.appendText('\u00A0\u00A0• ');
      webhookInfo.createEl('a', { text: 'ngrok', href: 'https://ngrok.com/download' });
      webhookInfo.appendText(' (recommended, free tier available)');
      webhookInfo.createEl('br');
      webhookInfo.appendText('\u00A0\u00A0• ');
      webhookInfo.createEl('a', {
        text: 'Cloudflare Tunnel',
        href: 'https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/'
      });
      webhookInfo.createEl('br');
      webhookInfo.appendText('\u00A0\u00A0• localtunnel (via npm)');
      webhookInfo.createEl('br');
      webhookInfo.createEl('br');
      webhookInfo.appendText('2. Start tunnel pointing to port ');
      webhookInfo.createEl('code', { text: '27123' });
      webhookInfo.appendText(' (Local REST API default)');
      webhookInfo.createEl('br');
      webhookInfo.appendText('3. Copy your tunnel URL and configure Linear webhook with:');
      webhookInfo.createEl('br');
      webhookInfo.appendText('\u00A0\u00A0');
      webhookInfo.createEl('code', {
        text: `https://your-tunnel-url${this.plugin.settings.webhookConfig.endpointPath}`
      });
      webhookInfo.createEl('br');
      webhookInfo.createEl('br');
      webhookInfo.appendText('📖 See ');
      webhookInfo.createEl('a', {
        text: 'README - Webhook Setup',
        href: 'https://github.com/your-repo/obsidian-linear-sync-plugin#webhook-setup'
      });
      webhookInfo.appendText(' for detailed instructions.');
    }
  }

  /**
   * Render sync direction settings
   */
  private renderSyncDirectionSettings(containerEl: HTMLElement) {
    // Primary choice: Sync direction
    new Setting(containerEl)
      .setName("Sync Direction")
      .setDesc("Control data flow between Linear and Obsidian")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("linear-to-obsidian", "Linear → Obsidian (read-only)")
          .addOption("bidirectional", "Bidirectional (Linear ↔ Obsidian)")
          .addOption("obsidian-to-linear", "Obsidian → Linear (write-only)")
          .setValue(this.plugin.settings.syncDirection)
          .onChange(async (value) => {
            this.plugin.settings.syncDirection = value as
              | "linear-to-obsidian"
              | "bidirectional"
              | "obsidian-to-linear";
            await this.plugin.saveSettings();
            this.plugin.initializeServices(); // Reinit services
            this.display(); // Refresh for conflict resolution
          }),
      );

    // Conditional: Conflict resolution (only for bidirectional)
    if (this.plugin.settings.syncDirection === "bidirectional") {
      new Setting(containerEl)
        .setName("Conflict Resolution")
        .setDesc("How to handle conflicts when both sources change")
        .addDropdown((dropdown) =>
          dropdown
            .addOption("most-recent-wins", "Most recent change wins")
            .addOption("linear-wins", "Linear always wins")
            .addOption("obsidian-wins", "Obsidian always wins")
            .setValue(this.plugin.settings.conflictResolution)
            .onChange(async (value) => {
              this.plugin.settings.conflictResolution = value as
                | "linear-wins"
                | "obsidian-wins"
                | "most-recent-wins";
              await this.plugin.saveSettings();
            }),
        );
    }
  }

  /**
   * Render multi-team management UI
   */
  private renderTeamManagement(containerEl: HTMLElement) {
    // Check for API key
    if (!this.plugin.settings.apiKey) {
      containerEl.createDiv({
        text: "⚠️ Enter API key first to manage teams",
        cls: "setting-item-description",
      });
      return;
    }

    // Check Linear client initialized
    if (!this.plugin.linearClient) {
      containerEl.createDiv({
        text: "⚠️ Linear client not initialized",
        cls: "setting-item-description",
      });
      return;
    }

    // Sync Teams button
    new Setting(containerEl)
      .setName("Sync Teams from Linear")
      .setDesc("Automatically discover all teams from your Linear workspace")
      .addButton((btn) =>
        btn
          .setButtonText("Sync Teams")
          .setCta()
          .onClick(async () => {
            await this.syncAllTeams();
          }),
      );

    // Get configured teams
    const _enabledTeams = getEnabledTeams(this.plugin.settings);
    const allTeamConfigs = Object.values(this.plugin.settings.teamConfigs);

    if (allTeamConfigs.length === 0) {
      containerEl.createDiv({
        text: 'No teams configured. Click "Sync Teams" above to discover teams from Linear.',
        cls: "setting-item-description mod-warning",
      });
      return;
    }

    // Show summary of discovered teams
    const enabledCount = allTeamConfigs.filter((t) => t.enabled).length;
    containerEl.createDiv({
      text: `${allTeamConfigs.length} team(s) discovered • ${enabledCount} enabled`,
      cls: "setting-item-description",
    });

    // Render team list
    const teamListContainer = containerEl.createDiv({
      cls: "team-list-container",
    });

    for (const teamConfig of allTeamConfigs) {
      this.renderTeamListItem(teamListContainer, teamConfig);
    }
  }

  /**
   * Render a single team list item
   */
  private renderTeamListItem(container: HTMLElement, teamConfig: TeamConfig) {
    const teamItem = container.createDiv({ cls: "team-list-item" });
    if (!teamConfig.enabled) {
      teamItem.addClass("disabled");
    }

    // Team info
    const teamInfo = teamItem.createDiv({ cls: "team-list-info" });

    teamInfo.createDiv({
      cls: "team-list-name",
      text: teamConfig.teamName,
    });

    teamInfo.createDiv({
      cls: "team-list-key",
      text: teamConfig.teamKey,
    });

    const statsText = [
      `${teamConfig.stateConfigs.length} states`,
      `Base: ${teamConfig.baseDirectory}`,
    ].join(" • ");

    teamInfo.createDiv({
      cls: "team-list-stats",
      text: statsText,
    });

    // Team actions
    const teamActions = teamItem.createDiv({ cls: "team-list-actions" });

    // Enable/Disable toggle
    new Setting(teamActions)
      .setName("")
      .setClass("no-border")
      .addToggle((toggle) => {
        toggle.setValue(teamConfig.enabled).onChange(async (value) => {
          teamConfig.enabled = value;

          // Update selectedTeamIds
          if (
            value &&
            !this.plugin.settings.selectedTeamIds.includes(teamConfig.teamId)
          ) {
            this.plugin.settings.selectedTeamIds.push(teamConfig.teamId);
          } else if (!value) {
            const index = this.plugin.settings.selectedTeamIds.indexOf(
              teamConfig.teamId,
            );
            if (index > -1) {
              this.plugin.settings.selectedTeamIds.splice(index, 1);
            }
          }

          await this.plugin.saveSettings();
          this.display();
        });
        toggle.toggleEl.setAttribute("aria-label", "Enable/disable team");
      });

    // Configure button
    new Setting(teamActions)
      .setName("")
      .setClass("no-border")
      .addButton((btn) =>
        btn.setButtonText("Configure").onClick(() => {
          const modal = new TeamSettingsModal(
            this.app,
            this.plugin,
            teamConfig.teamId,
          );
          modal.open();

          // Refresh display when modal closes
          modal.onClose = () => {
            this.display();
          };
        }),
      );
  }

  /**
   * Get default directory path for state type
   */
  private getDefaultDirectoryPath(stateType: string) {
    const mapping: Record<string, string | null> = {
      backlog: null,
      unstarted: "planning",
      started: "in-progress",
      completed: "done",
      canceled: null,
    };

    return mapping[stateType] || stateType;
  }

  /**
   * Sync all teams from Linear workspace
   */
  private async syncAllTeams() {
    try {
      if (!this.plugin.linearClient) {
        new Notice("Linear client not initialized");
        return;
      }

      // Show progress
      const loadingNotice = new Notice("Discovering teams from Linear...", 0);

      // Fetch all teams
      const teams = await this.plugin.linearClient.fetchTeams();

      // Filter out already configured teams
      const configuredTeamIds = Object.keys(this.plugin.settings.teamConfigs);
      const newTeams = teams.filter(
        (team) => !configuredTeamIds.includes(team.id),
      );

      if (newTeams.length === 0) {
        loadingNotice.hide();
        new Notice("No new teams found. All teams are already configured.");
        return;
      }

      // Configure each new team with progress updates
      let successCount = 0;
      for (const team of newTeams) {
        try {
          // Update progress
          loadingNotice.setMessage(
            `Configuring team ${successCount + 1}/${newTeams.length}: ${
              team.name
            }...`,
          );

          // Fetch team config with states
          const teamConfig = await this.plugin.linearClient.fetchTeamConfig(
            team.id,
          );
          const states = await teamConfig.states();

          // Try to fetch workspace info
          let workspaceId: string | undefined;
          let workspaceName: string | undefined;
          try {
            const org = await team.organization;
            workspaceId = org?.id;
            workspaceName = org?.name;
          } catch (error) {
            // Workspace info optional
          }

          // Create state configs with sensible defaults
          const stateConfigs = states.nodes.map((state, index) => ({
            stateId: state.id,
            stateName: state.name,
            stateType: state.type,
            stateColor: state.color,
            statePosition: index,
            displayOrder: index, // Default to Linear's order
            isEnabled: false, // Disabled by default - user chooses which to enable
            useSubdirectory: false,
            directoryPath: null,
            templateFiles: [],
            kanbanColumn: `${this.getStateEmoji(state.type)} ${state.name}`,
          }));

          // Create team config (disabled by default for user control)
          const newTeamConfig: TeamConfig = {
            teamId: team.id,
            teamName: team.name,
            teamKey: team.key,
            ...(workspaceId ? { workspaceId } : {}),
            ...(workspaceName ? { workspaceName } : {}),
            enabled: false, // KEY: disabled by default - user chooses which to enable
            baseDirectory: `Linear/${team.name.replace(/[^a-zA-Z0-9]/g, "-")}`,
            stateConfigs,
          };

          // Add to settings (NOT to selectedTeamIds until user enables)
          this.plugin.settings.teamConfigs[team.id] = newTeamConfig;
          successCount++;
        } catch (error) {
          console.error(
            `[Linear Sync] Failed to configure team ${team.name}:`,
            error,
          );
          // Continue with other teams
        }
      }

      // Save settings and refresh display
      await this.plugin.saveSettings();
      loadingNotice.hide();
      this.display(); // Refresh UI to show new teams

      new Notice(
        `✅ Discovered ${successCount} team${
          successCount !== 1 ? "s" : ""
        }. Enable teams below to start syncing.`,
      );
    } catch (error) {
      const errorMessage = String(error);
      new Notice(`Failed to sync teams: ${errorMessage}`);
      console.error("[Linear Sync] Team sync error:", error);
    }
  }

  /**
   * Get Local REST API plugin settings
   */
  private getLocalRestApiSettings() {
    // Access internal plugin API - unavoidable as Obsidian doesn't expose plugin settings types
    const plugins = this.app.plugins as unknown;
    if (!plugins || typeof plugins !== "object") return null;

    const pluginsMap = (plugins as { plugins?: Record<string, unknown> })
      .plugins;
    if (!pluginsMap) return null;

    const localRestApiPlugin = pluginsMap["obsidian-local-rest-api"];
    if (!localRestApiPlugin || typeof localRestApiPlugin !== "object")
      return null;

    const settings = (localRestApiPlugin as { settings?: unknown }).settings;
    if (!settings || typeof settings !== "object") return null;

    // Validate and extract known properties
    const result: { port?: number; apiKey?: string } = {};

    if ("port" in settings) {
      const port = (settings as { port: unknown }).port;
      if (typeof port === "number") {
        result.port = port;
      }
    }

    if ("apiKey" in settings) {
      const apiKey = (settings as { apiKey: unknown }).apiKey;
      if (typeof apiKey === "string") {
        result.apiKey = apiKey;
      }
    }

    return result;
  }

  /**
   * Get emoji for state type
   */
  private getStateEmoji(stateType: string) {
    const emojis: Record<string, string> = {
      backlog: "📋",
      unstarted: "📝",
      started: "🚧",
      completed: "✅",
      canceled: "🗑️",
    };
    return emojis[stateType] || "📌";
  }
}
