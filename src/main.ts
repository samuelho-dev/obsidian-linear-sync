/**
 * Linear Sync Plugin - Simplified Architecture
 *
 * Main plugin entry point with simplified service architecture.
 * Uses centralized event handling and consolidated orchestrators.
 */

import { Plugin, Notice } from 'obsidian';
import type { App } from 'obsidian';
import { LinearSyncSettingTab } from './settings/linear-sync-setting-tab';
import { SetupWizardModal } from './ui/setup-wizard-modal';
import { LinearClient } from './adapters/linear/linear-client';
import { VaultAdapter } from './adapters/obsidian/vault-adapter';
import { VaultEventManager } from './infrastructure/obsidian/vault-event-manager';
import { SyncOrchestrator } from './domain/sync/sync-orchestrator';
import { UnifiedChangeDetector } from './domain/sync/unified-change-detector';
import { WebhookEndpointService } from './adapters/webhook/webhook-endpoint-service';
import { WebhookProcessorService } from './adapters/webhook/webhook-processor-service';
import { KanbanChangeDetector } from './domain/kanban/kanban-change-detector';
import type {
  PluginSettings,
  TeamConfig,
} from './config/settings';
import { mergeWithDefaults, createSyncFieldConfig } from './config/settings';

/**
 * Extended Obsidian App interface for internal settings API
 */
interface ObsidianAppWithSettings extends App {
  setting: {
    open(): void;
    openTabById(id: string): void;
  };
}

/**
 * Linear Sync Plugin
 *
 * Simplified architecture with centralized services.
 */
export default class LinearSyncPlugin extends Plugin {
  /** Plugin settings */
  settings!: PluginSettings;

  /** Core services */
  linearClient?: LinearClient;
  vaultAdapter!: VaultAdapter;
  eventManager!: VaultEventManager;
  syncOrchestrator?: SyncOrchestrator;
  changeDetector!: UnifiedChangeDetector;
  kanbanDetector!: KanbanChangeDetector;
  webhookEndpoint?: WebhookEndpointService;
  webhookProcessor?: WebhookProcessorService;

  // Auto-sync is managed by Obsidian's registerInterval

  /** Sync state */
  private syncInProgress = false;
  private lastSyncTime?: Date;

  /** UI elements */
  private statusBarItem?: HTMLElement;

  /**
   * Plugin initialization
   */
  async onload() {
    console.log('Loading Linear Sync Plugin v2.0.0 - Simplified Architecture');

    // Load settings
    await this.loadSettings();

    // Initialize core services
    this.initializeServices();

    // Register settings tab
    this.addSettingTab(new LinearSyncSettingTab(this.app, this));

    // Initialize UI
    this.initializeUI();

    // Register commands
    this.registerCommands();

    // Check for initial setup
    if (!this.settings.apiKey) {
      console.log('[Linear Sync] No API key found, showing setup wizard');
      this.showSetupWizard();
      return;
    }

    // Initialize Linear client and start services
    await this.initializeLinearClient();
    this.startServices();
  }

  /**
   * Initialize core services
   */
  initializeServices() {
    // Initialize adapters
    this.vaultAdapter = new VaultAdapter(this.app);

    // Initialize centralized event manager
    this.eventManager = new VaultEventManager(this.app, this);

    // Initialize change detectors
    this.changeDetector = new UnifiedChangeDetector();
    this.kanbanDetector = new KanbanChangeDetector();
  }

  /**
   * Initialize Linear client and orchestrator
   */
  private async initializeLinearClient() {
    if (!this.settings.apiKey) {
      return;
    }

    try {
      // Create Linear client
      this.linearClient = new LinearClient(this.settings.apiKey);

      // Test connection
      await this.linearClient.fetchTeams();

      // Create sync orchestrator
      this.syncOrchestrator = new SyncOrchestrator(
        this.app,
        this.linearClient,
        this.vaultAdapter,
      );

      // Webhook services will be initialized separately when Local REST API is available

      console.log('[Linear Sync] Linear client initialized successfully');
    } catch (error) {
      console.error('[Linear Sync] Failed to initialize Linear client:', error);
      new Notice('❌ Failed to connect to Linear. Check your API key.');
    }
  }

  /**
   * Start background services
   */
  private startServices() {
    // Start centralized event manager
    this.eventManager.start();

    // Register team handlers for each enabled team (only if bidirectional sync is enabled)
    for (const [teamId, teamConfig] of Object.entries(
      this.settings.teamConfigs,
    )) {
      if (teamConfig.enabled) {
        // Only register handlers if we need to sync Obsidian → Linear
        if (
          this.settings.syncDirection === "bidirectional" ||
          this.settings.syncDirection === "obsidian-to-linear"
        ) {
          this.registerTeamHandlers(teamId, teamConfig);
        }
      }
    }

    // Start sync based on selected method
    if (this.settings.syncMethod === "polling") {
      // Start polling timer
      if (this.settings.pollingConfig.intervalMinutes > 0) {
        this.startAutoSync();
      }
    } else if (this.settings.syncMethod === "webhook") {
      // Start webhook processor
      if (this.webhookProcessor) {
        void this.webhookProcessor.start();
      }
    }
  }

  /**
   * Register event handlers for a team
   */
  private registerTeamHandlers(teamId: string, teamConfig: TeamConfig) {
    // Register file change handler
    this.eventManager.registerTeamHandlers(teamId, {
      fileChangeHandler: async (file, _teamId) => {
        if (!this.syncOrchestrator) return;

        const syncFields = createSyncFieldConfig(this.settings);
        await this.syncOrchestrator.handleMetadataChange(
          file,
          teamConfig,
          syncFields,
        );

        // Mark the file as written by plugin to prevent loops
        this.eventManager.markPluginWrite(file.path);
      },

      kanbanChangeHandler: async (file, _teamId) => {
        if (!this.syncOrchestrator || !this.linearClient) return;

        // Read kanban content
        const newContent = await this.app.vault.read(file);
        const oldContent =
          this.kanbanDetector.getCachedContent(file.path) || '';

        // Detect changes
        const changes = this.changeDetector.detectKanbanChanges(
          oldContent,
          newContent,
        );
        if (changes.length === 0) {
          return;
        }

        // Get workflow states
        const states = await this.linearClient.fetchWorkflowStates();

        // Apply changes
        await this.syncOrchestrator.handleKanbanChanges(changes, states);

        // Update cache
        this.kanbanDetector.updateCache(file.path, newContent);
      },
    });

    console.log(
      `[Linear Sync] Registered handlers for team: ${teamConfig.teamName}`,
    );
  }

  /**
   * Initialize UI elements
   */
  private initializeUI() {
    // Add ribbon icon
    this.addRibbonIcon(
      'git-pull-request',
      'Linear Sync',
      () => {
        void this.performFullSync();
      },
    );

    // Add status bar item
    this.statusBarItem = this.addStatusBarItem();
    this.updateStatusBar('idle');
  }

  /**
   * Register plugin commands
   */
  private registerCommands() {
    // Sync from Linear (with cache)
    this.addCommand({
      id: 'sync-from-linear',
      name: 'Sync from Linear',
      callback: () => {
        void this.performFullSync();
      },
    });

    // Force sync from Linear (clear cache)
    this.addCommand({
      id: 'force-sync-from-linear',
      name: 'Force sync from Linear (clear cache)',
      callback: () => {
        void this.performFullSync(true);
      },
    });

    // Run setup wizard
    this.addCommand({
      id: 'run-setup-wizard',
      name: 'Run Setup Wizard',
      callback: () => {
        this.showSetupWizard();
      },
    });
  }

  /**
   * Perform full sync from Linear
   */
  async performFullSync(forceFull = false) {
    if (!this.linearClient || !this.syncOrchestrator) {
      new Notice('⚠️ Please configure Linear API key in settings');
      return;
    }

    if (this.syncInProgress) {
      new Notice('⚠️ Sync already in progress');
      return;
    }

    const enabledTeams = Object.entries(this.settings.teamConfigs).filter(
      ([_, config]) => config.enabled,
    );

    if (enabledTeams.length === 0) {
      new Notice('⚠️ Please enable at least one team in settings');
      return;
    }

    this.syncInProgress = true;
    this.updateStatusBar('syncing');

    // Clear cache if forced
    if (forceFull && this.linearClient) {
      this.linearClient.clearCache();
    }

    try {
      console.log(
        `[Linear Sync] Starting sync for ${enabledTeams.length} team(s)...`,
      );
      new Notice(`🔄 Syncing ${enabledTeams.length} team(s) with Linear...`);

      let totalIssues = 0;
      let totalErrors = 0;

      // Sync each team
      for (const [_teamId, teamConfig] of enabledTeams) {
        const syncFields = createSyncFieldConfig(this.settings);

        // Determine sync type
        const shouldIncremental =
          !forceFull &&
          this.lastSyncTime &&
          Date.now() - this.lastSyncTime.getTime() < 24 * 60 * 60 * 1000; // Less than 24 hours

        const result =
          shouldIncremental && this.lastSyncTime
            ? await this.syncOrchestrator.incrementalSync(
                teamConfig,
                syncFields,
                this.lastSyncTime,
              )
            : await this.syncOrchestrator.fullSync(teamConfig, syncFields);

        totalIssues += result.issueCount;
        totalErrors += result.errors.length;

        // Log errors if any
        if (result.errors.length > 0) {
          console.error(
            `[Linear Sync] Errors for team ${teamConfig.teamName}:`,
            result.errors,
          );
        }
      }

      // Update last sync time
      this.lastSyncTime = new Date();

      // Show results
      if (totalErrors > 0) {
        console.warn(`[Linear Sync] Completed with ${totalErrors} errors`);
        new Notice(
          `⚠️ Synced ${totalIssues} issues with ${totalErrors} errors`,
        );
        this.updateStatusBar(
          'warning',
          `${totalIssues} issues (${totalErrors} errors)`,
        );
      } else {
        console.log(`[Linear Sync] Sync completed: ${totalIssues} issues`);
        new Notice(
          `✅ Synced ${totalIssues} issues from ${enabledTeams.length} team(s)`,
        );
        this.updateStatusBar('success', `${totalIssues} issues`);
      }
    } catch (error) {
      console.error('[Linear Sync] Sync failed:', error);
      new Notice(`❌ Sync failed: ${String(error)}`);
      this.updateStatusBar('error');
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Start auto-sync interval (polling mode)
   */
  private startAutoSync() {
    const intervalMs = this.settings.pollingConfig.intervalMinutes * 60 * 1000;

    // Use Obsidian's registerInterval for automatic cleanup
    this.registerInterval(
      window.setInterval(() => {
        void this.performFullSync();
      }, intervalMs),
    );

    console.log(
      `[Linear Sync] Polling enabled every ${this.settings.pollingConfig.intervalMinutes} minutes`,
    );
  }


  /**
   * Setup webhook services (called by settings)
   */
  setupWebhookProcessor() {
    // Clean up old services
    if (this.webhookProcessor) {
      this.webhookProcessor.stop();
      delete (this as any).webhookProcessor;
    }
    if (this.webhookEndpoint) {
      this.webhookEndpoint.unregister();
      delete (this as any).webhookEndpoint;
    }

    // Setup new services if webhook mode enabled
    if (this.settings.syncMethod === "webhook") {
      this.setupWebhookServices();
    }
  }

  /**
   * Initialize webhook services with Local REST API integration
   */
  private setupWebhookServices() {
    // Check if Local REST API is available
    if (!this.app.plugins?.enabledPlugins?.has("obsidian-local-rest-api")) {
      console.warn('[Linear Sync] Local REST API plugin not available');
      return;
    }

    try {
      // Create endpoint service
      this.webhookEndpoint = new WebhookEndpointService(
        this.app,
        this.manifest,
        this.settings.webhookConfig.endpointPath,
        this.settings.webhookConfig.linearWebhookSecret,
      );
      this.webhookEndpoint.register();

      // Create processor service
      if (this.syncOrchestrator && this.linearClient) {
        this.webhookProcessor = new WebhookProcessorService(
          this.app,
          this.linearClient,
          this.syncOrchestrator,
          this.webhookEndpoint,
          this.settings.webhookConfig.maxRetries,
          this.settings.teamConfigs,
        );
        this.webhookProcessor.start();
      }

      console.log('[Linear Sync] Webhook services initialized');
    } catch (error) {
      console.error('[Linear Sync] Failed to setup webhook services:', error);
      new Notice('❌ Failed to setup webhook endpoint');
    }
  }

  /**
   * Update status bar
   */
  private updateStatusBar(
    status: 'idle' | 'syncing' | 'success' | 'warning' | 'error',
    details?: string,
  ) {
    if (!this.statusBarItem) return;

    const icons = {
      idle: '🔄',
      syncing: '⏳',
      success: '✅',
      warning: '⚠️',
      error: '❌',
    };

    const text = details
      ? `${icons[status]} Linear: ${details}`
      : `${icons[status]} Linear Sync`;
    this.statusBarItem.setText(text);
  }

  /**
   * Show setup wizard
   */
  private showSetupWizard() {
    new SetupWizardModal(this.app, this).open();
  }

  /**
   * Load plugin settings
   */
  async loadSettings() {
    const rawData = (await this.loadData()) as Partial<PluginSettings> | null;
    this.settings = mergeWithDefaults(rawData || {});

    // Migration: Add isEnabled and displayOrder fields to existing state configs
    let needsMigration = false;
    for (const teamConfig of Object.values(this.settings.teamConfigs)) {
      for (const stateConfig of teamConfig.stateConfigs) {
        // Migration 1: Add isEnabled field
        if (stateConfig.isEnabled === undefined) {
          // Infer from existing configuration:
          // If state has subdirectory enabled OR templates configured, it was "selected"
          stateConfig.isEnabled = !!(
            stateConfig.useSubdirectory ||
            (stateConfig.templateFiles && stateConfig.templateFiles.length > 0)
          );
          needsMigration = true;
        }

        // Migration 2: Add displayOrder field
        if (stateConfig.displayOrder === undefined) {
          // Default to Linear's original position
          stateConfig.displayOrder = stateConfig.statePosition;
          needsMigration = true;
        }
      }
    }

    // Save migrated data
    if (needsMigration) {
      console.log('[Linear Sync] Migrated state configs to include isEnabled and displayOrder fields');
      await this.saveSettings();
    }
  }

  /**
   * Save plugin settings
   */
  async saveSettings() {
    await this.saveData(this.settings);

    // Reinitialize services if API key changed
    if (this.linearClient) {
      await this.initializeLinearClient();
    }
  }

  /**
   * Open plugin settings
   */
  openSettings() {
    const appWithSettings = this.app as ObsidianAppWithSettings;
    appWithSettings.setting.open();
    appWithSettings.setting.openTabById('linear-sync');
  }

  /**
   * Mark file as written by plugin
   */
  markPluginWrite(filePath: string) {
    this.eventManager.markPluginWrite(filePath);
  }

  /**
   * Plugin cleanup
   */
  onunload() {
    console.log('Unloading Linear Sync Plugin');

    // Stop event manager (handlers are automatically cleaned up by Obsidian)
    if (this.eventManager) {
      this.eventManager.stop();
    }

    // Stop webhook services
    if (this.webhookProcessor) {
      this.webhookProcessor.stop();
    }
    if (this.webhookEndpoint) {
      this.webhookEndpoint.unregister();
    }
  }
}
