/**
 * Plugin Settings - v1.0 Configuration
 *
 * Simple polling-based sync configuration for v1.
 * Webhook support planned for v3.0.
 *
 * Main types:
 * 1. PluginSettings - User-configurable options (persisted to disk)
 * 2. SyncConfig - Runtime sync configuration (derived from settings)
 * 3. TeamConfig - Team-specific configuration with state mappings
 */

// =============================================================================
// SYNC CONFIGURATION
// =============================================================================
// Sync method types are defined inline in PluginSettings

/**
 * External Connection Configuration (Enabled)
 *
 * For n8n/MCP integration when enabled
 */
export interface EnabledExternalConnection {
  enabled: true;
  connectionUrl: string;
  authToken: string;
  timeout: number;
  retryPolicy: {
    maxAttempts: number;
    backoffMs: number;
  };
}

/**
 * External Connection Configuration (Disabled)
 */
export interface DisabledExternalConnection {
  enabled: false;
}

/**
 * External Connection Configuration
 *
 * For n8n/MCP integration
 */
export type ExternalConnection =
  | EnabledExternalConnection
  | DisabledExternalConnection;

// =============================================================================
// TEAM AND STATE CONFIGURATION
// =============================================================================

/**
 * State Configuration for a specific team
 *
 * Individual workflow state configuration with directory and template mappings.
 * State types are configurable and determined by Linear workspace configuration.
 */
export interface StateConfig {
  /** Linear state ID */
  stateId: string;
  /** State name (e.g., "In Progress") */
  stateName: string;
  /** State type - configurable per Linear workspace (e.g., "started", "backlog", etc.) */
  stateType: string;
  /** State color (hex) */
  stateColor: string;
  /** Display position from Linear (original order, immutable) */
  statePosition: number;
  /** User's custom display order in UI (mutable via drag-and-drop) */
  displayOrder: number;
  /** Whether this state is enabled for sync and file generation */
  isEnabled: boolean;
  /** Whether to use a subdirectory for this state */
  useSubdirectory: boolean;
  /** Directory path for this state relative to team folder (e.g., "planning", "in-progress") - only used if useSubdirectory is true */
  directoryPath: string | null;
  /** Template files to generate for this state (full vault paths, e.g., ["templates/prd.md", "templates/spec.md"]) */
  templateFiles: string[];
  /** Kanban column name */
  kanbanColumn: string;
}

/**
 * Team Configuration
 *
 * Configuration for a specific Linear team including workspace context,
 * state mappings, and directory structure.
 */
export interface TeamConfig {
  /** Team ID from Linear */
  teamId: string;
  /** Team name (e.g., "Engineering") */
  teamName: string;
  /** Team key (e.g., "ENG") */
  teamKey: string;
  /** Workspace ID (optional) */
  workspaceId?: string;
  /** Workspace name (optional) */
  workspaceName?: string;
  /** Whether this team is enabled for sync */
  enabled: boolean;
  /** Base directory for this team (e.g., "kanban/engineering") */
  baseDirectory: string;
  /** State configurations for this team */
  stateConfigs: StateConfig[];
}

// =============================================================================
// SYNC FIELD CONFIGURATION
// =============================================================================

/**
 * Sync Field Configuration
 *
 * Determines which fields should be included in frontmatter metadata.
 */
export interface SyncFieldConfig {
  /** Sync issue priority field */
  priority: boolean;
  /** Sync issue estimate field */
  estimate: boolean;
  /** Sync due date field */
  dueDate: boolean;
  /** Sync assignee field */
  assignee: boolean;
  /** Sync labels field */
  labels: boolean;
}

// =============================================================================
// PLUGIN SETTINGS
// =============================================================================

/**
 * Plugin Settings
 *
 * User-configurable options persisted to data.json.
 * v1.0: Bidirectional sync with polling and webhook support.
 * Supports multi-team/multi-workspace configuration.
 */
export interface PluginSettings {
  // Authentication
  /** Linear API key */
  apiKey: string;

  // Multi-team support
  /** Selected team IDs for sync */
  selectedTeamIds: string[];
  /** Team configurations by team ID */
  teamConfigs: Record<string, TeamConfig>;

  // Sync method - polling OR webhook (mutually exclusive)
  /** Primary sync trigger mechanism */
  syncMethod: "polling" | "webhook";

  // Polling configuration (only used when syncMethod === "polling")
  /** Polling-specific settings */
  pollingConfig: {
    /** How often to check for updates (minutes, 1-60) */
    intervalMinutes: number;
  };

  // Webhook configuration (only used when syncMethod === "webhook")
  /** Webhook-specific settings */
  webhookConfig: {
    /** Webhook endpoint path (served by Local REST API plugin) */
    endpointPath: string;
    /** Linear webhook secret for HMAC verification */
    linearWebhookSecret?: string;
    /** Processing batch size */
    batchSize: number;
    /** Max retry attempts for failed events */
    maxRetries: number;
  };

  // Sync direction - replaces bidirectionalSync wrapper
  /** Control data flow between Linear and Obsidian */
  syncDirection: "linear-to-obsidian" | "bidirectional" | "obsidian-to-linear";
  /** Conflict resolution (only used when syncDirection === "bidirectional") */
  conflictResolution: "linear-wins" | "obsidian-wins" | "most-recent-wins";

  // Field sync
  /** Sync issue priority */
  syncPriority: boolean;
  /** Sync issue estimates */
  syncEstimate: boolean;
  /** Sync due dates */
  syncDueDate: boolean;

  // External connection (for n8n/MCP integration)
  /** External connection configuration */
  externalConnection: ExternalConnection;

  // Sync state tracking
  /** Sync state tracking */
  syncState: {
    /** Last full sync timestamp (ISO) */
    lastFullSync: string | null;
    /** Last incremental sync timestamp (ISO) */
    lastIncrementalSync: string | null;
    /** Last synced updatedAt from Linear (ISO) */
    lastSyncedUpdatedAt: string | null;
    /** Incremental sync counter (for hybrid strategy) */
    incrementalSyncCount?: number;
  };

  // Incremental sync configuration
  /** Incremental sync settings */
  incrementalSync: {
    /** Enable incremental sync (only fetch changed issues) */
    enabled: boolean;
    /** Full sync interval (perform full sync every N incremental syncs) */
    fullSyncInterval: number;
  };

  // UI state manager
  /** State manager for UI */
  stateManager: {
    /** Selected team info (cached for UI) */
    selectedTeam: {
      id: string;
      name: string;
      key: string;
    } | null;
    /** Kanban column to state ID mapping */
    columnToStateId: Record<string, string>;
  };
}

/**
 * Default plugin settings
 */
export const DEFAULT_SETTINGS: PluginSettings = {
  // Authentication
  apiKey: "",

  // Multi-team support
  selectedTeamIds: [],
  teamConfigs: {},

  // Sync method (default: polling)
  syncMethod: "polling",

  // Polling configuration
  pollingConfig: {
    intervalMinutes: 5,
  },

  // Webhook configuration
  webhookConfig: {
    endpointPath: "/linear/webhook",
    batchSize: 10,
    maxRetries: 3,
  },

  // Sync direction (default: read-only from Linear)
  syncDirection: "linear-to-obsidian",
  conflictResolution: "most-recent-wins",

  // Field sync
  syncPriority: true,
  syncEstimate: true,
  syncDueDate: true,

  // External connection
  externalConnection: {
    enabled: false,
  },

  // Sync state
  syncState: {
    lastFullSync: null,
    lastIncrementalSync: null,
    lastSyncedUpdatedAt: null,
    incrementalSyncCount: 0,
  },

  // Incremental sync
  incrementalSync: {
    enabled: true, // Enable by default for better performance
    fullSyncInterval: 10, // Full sync every 10 incremental syncs
  },

  // UI state manager
  stateManager: {
    selectedTeam: null,
    columnToStateId: {},
  },
};

// =============================================================================
// SETTINGS VALIDATION
// =============================================================================

/**
 * Validate plugin settings
 *
 * @param settings - Settings to validate
 * @returns Array of validation errors (empty if valid)
 */
export function validateSettings(settings: Partial<PluginSettings>) {
  const errors: string[] = [];

  // Required fields
  if (!settings.apiKey || settings.apiKey.trim() === "") {
    errors.push("API key is required");
  }

  return errors;
}

/**
 * Validate URL format
 *
 * @param url - URL string to validate
 * @returns True if valid HTTP/HTTPS URL
 */
export function isValidUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validate bearer token format
 *
 * @param token - Bearer token to validate
 * @returns True if valid bearer token format
 */
export function isValidBearerToken(token: string) {
  // Bearer tokens should be non-empty strings without spaces
  return token.length > 0 && !token.includes(" ");
}

/**
 * Merge partial settings with defaults
 *
 * @param partial - Partial settings from disk
 * @returns Complete settings with defaults
 */
export function mergeWithDefaults(partial: Partial<PluginSettings>) {
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    // Ensure multi-team fields exist
    selectedTeamIds:
      partial.selectedTeamIds ?? DEFAULT_SETTINGS.selectedTeamIds,
    teamConfigs: partial.teamConfigs ?? DEFAULT_SETTINGS.teamConfigs,
    // Ensure sync method exists
    syncMethod: partial.syncMethod ?? DEFAULT_SETTINGS.syncMethod,
    // Ensure polling config exists
    pollingConfig: {
      ...DEFAULT_SETTINGS.pollingConfig,
      ...(partial.pollingConfig || {}),
    },
    // Ensure webhook config exists
    webhookConfig: {
      ...DEFAULT_SETTINGS.webhookConfig,
      ...(partial.webhookConfig || {}),
    },
    // Ensure sync direction exists
    syncDirection: partial.syncDirection ?? DEFAULT_SETTINGS.syncDirection,
    conflictResolution: partial.conflictResolution ?? DEFAULT_SETTINGS.conflictResolution,
    // Ensure nested objects are merged properly
    externalConnection: {
      ...DEFAULT_SETTINGS.externalConnection,
      ...(partial.externalConnection || {}),
    },
    syncState: {
      ...DEFAULT_SETTINGS.syncState,
      ...(partial.syncState || {}),
    },
    stateManager: {
      ...DEFAULT_SETTINGS.stateManager,
      ...(partial.stateManager || {}),
    },
  };
}

// =============================================================================
// TEAM CONFIGURATION HELPERS
// =============================================================================

/**
 * Get all enabled team configurations
 *
 * @param settings - Plugin settings
 * @returns Array of enabled team configs
 */
export function getEnabledTeams(settings: PluginSettings) {
  return settings.selectedTeamIds
    .map((teamId) => settings.teamConfigs[teamId])
    .filter(
      (config): config is TeamConfig => config !== undefined && config.enabled,
    );
}

/**
 * Get team configuration by ID
 *
 * @param settings - Plugin settings
 * @param teamId - Team ID
 * @returns Team config or undefined
 */
export function getTeamConfig(settings: PluginSettings, teamId: string) {
  return settings.teamConfigs[teamId];
}

/**
 * Check if a team is enabled for sync
 *
 * @param settings - Plugin settings
 * @param teamId - Team ID
 * @returns True if team is enabled
 */
export function isTeamEnabled(settings: PluginSettings, teamId: string) {
  const config = getTeamConfig(settings, teamId);
  return (
    config !== undefined &&
    config.enabled &&
    settings.selectedTeamIds.includes(teamId)
  );
}

/**
 * Create SyncFieldConfig from PluginSettings
 *
 * @param settings - Plugin settings
 * @returns Sync field configuration
 */
export function createSyncFieldConfig(settings: PluginSettings) {
  return {
    priority: settings.syncPriority,
    estimate: settings.syncEstimate,
    dueDate: settings.syncDueDate,
    assignee: true, // Always sync assignee
    labels: true, // Always sync labels
  };
}

/**
 * Check if bidirectional sync (Obsidian → Linear) is enabled
 *
 * @param settings - Plugin settings
 * @returns True if changes should sync from Obsidian to Linear
 */
export function isBidirectionalSyncEnabled(settings: PluginSettings): boolean {
  return settings.syncDirection === "bidirectional" ||
         settings.syncDirection === "obsidian-to-linear";
}

/**
 * Check if Linear → Obsidian sync is enabled
 *
 * @param settings - Plugin settings
 * @returns True if changes should sync from Linear to Obsidian
 */
export function isLinearToObsidianEnabled(settings: PluginSettings): boolean {
  return settings.syncDirection === "linear-to-obsidian" ||
         settings.syncDirection === "bidirectional";
}
