# Configuration Management

Plugin settings schemas, default configurations, and configuration utilities for the Linear Sync plugin.

## 📄 Files

| File | Purpose |
|------|---------|
| `settings.ts` | Complete settings schema and configuration types |

## 🎯 Purpose

The configuration module provides:
- TypeScript interfaces for all settings
- Default configuration values
- Settings validation and merging
- Configuration factory functions
- Type-safe settings access

## 📋 Configuration Schema

### Plugin Settings

```typescript
export interface PluginSettings {
  // API Configuration
  apiKey: string;

  // Team Configurations
  teamConfigs: Record<string, TeamConfig>;

  // Sync Configuration
  realTimeSync: boolean;
  syncMode: SyncModeConfig;

  // Field Sync Options
  syncFields: SyncFieldConfig;

  // Webhook Configuration
  webhookConfig: WebhookConfig;

  // UI Configuration
  showStatusBar: boolean;
  showNotifications: boolean;

  // Advanced Options
  cacheTimeout: number;
  debugMode: boolean;
}
```

### Team Configuration

```typescript
export interface TeamConfig {
  // Identifiers
  teamId: string;
  teamName: string;
  teamKey: string;
  workspaceId?: string;
  workspaceName?: string;

  // Settings
  enabled: boolean;
  baseDirectory: string;
  templateDirectory: string;

  // State Configuration
  stateConfigs: StateConfig[];

  // Options
  organizeByState: boolean;
  createKanbanBoard: boolean;
  kanbanBoardPath?: string;
}
```

### State Configuration

```typescript
export interface StateConfig {
  // Linear State
  stateId: string;
  stateName: string;
  stateType: 'backlog' | 'unstarted' | 'started' | 'completed' | 'canceled';

  // Vault Mapping
  folderName: string;
  kanbanColumn: string;

  // Options
  isArchived?: boolean;
  sortOrder?: number;
}
```

### Sync Field Configuration

```typescript
export interface SyncFieldConfig {
  // Core Fields (always synced)
  title: true;
  state: true;
  identifier: true;

  // Optional Fields
  priority: boolean;
  estimate: boolean;
  dueDate: boolean;
  assignee: boolean;
  labels: boolean;
  project: boolean;
  cycle: boolean;
  parent: boolean;

  // Content Fields
  description: boolean;
  comments: boolean;
  attachments: boolean;

  // Metadata Fields
  createdAt: boolean;
  updatedAt: boolean;
  completedAt: boolean;
}
```

### Webhook Configuration

```typescript
export interface WebhookConfig {
  enabled: boolean;
  queueFilePath: string;
  processingInterval: number; // seconds
  maxRetries: number;
  retryDelay: number; // milliseconds
}
```

## 🏭 Configuration Factories

### Default Settings

```typescript
export const DEFAULT_SETTINGS: PluginSettings = {
  apiKey: '',
  teamConfigs: {},
  realTimeSync: true,
  syncMode: {
    type: 'interval',
    intervalMinutes: 15,
    syncOnStartup: true
  },
  syncFields: createDefaultSyncFields(),
  webhookConfig: {
    enabled: false,
    queueFilePath: '.linear-webhook-queue.json',
    processingInterval: 5,
    maxRetries: 3,
    retryDelay: 1000
  },
  showStatusBar: true,
  showNotifications: true,
  cacheTimeout: 300000, // 5 minutes
  debugMode: false
};
```

### Factory Functions

```typescript
export function createTeamConfig(
  teamId: string,
  teamName: string,
  teamKey: string
): TeamConfig {
  return {
    teamId,
    teamName,
    teamKey,
    enabled: true,
    baseDirectory: teamName,
    templateDirectory: `templates/${teamName.toLowerCase()}`,
    stateConfigs: [],
    organizeByState: true,
    createKanbanBoard: false
  };
}

export function createSyncFieldConfig(
  settings: Partial<SyncFieldConfig> = {}
): SyncFieldConfig {
  return {
    ...createDefaultSyncFields(),
    ...settings
  };
}

export function createStateConfig(
  state: WorkflowState
): StateConfig {
  return {
    stateId: state.id,
    stateName: state.name,
    stateType: mapStateType(state.type),
    folderName: state.name,
    kanbanColumn: state.name,
    sortOrder: state.position
  };
}
```

## 🔄 Settings Management

### Merging Settings

```typescript
export function mergeWithDefaults(
  partial: Partial<PluginSettings>
): PluginSettings {
  // Deep merge with defaults
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    pollingConfig: {
      ...DEFAULT_SETTINGS.pollingConfig,
      ...(partial.pollingConfig || {})
    },
    webhookConfig: {
      ...DEFAULT_SETTINGS.webhookConfig,
      ...(partial.webhookConfig || {})
    },
    externalConnection: {
      ...DEFAULT_SETTINGS.externalConnection,
      ...(partial.externalConnection || {})
    },
    syncState: {
      ...DEFAULT_SETTINGS.syncState,
      ...(partial.syncState || {})
    },
    stateManager: {
      ...DEFAULT_SETTINGS.stateManager,
      ...(partial.stateManager || {})
    }
  };
}
```

### Settings Validation

```typescript
export function validateSettings(
  settings: unknown
): settings is PluginSettings {
  if (!isObject(settings)) return false;

  // Validate required fields
  if (!isString(settings.apiKey)) return false;
  if (!isObject(settings.teamConfigs)) return false;

  // Validate team configs
  for (const config of Object.values(settings.teamConfigs)) {
    if (!validateTeamConfig(config)) return false;
  }

  return true;
}

function validateTeamConfig(config: unknown): config is TeamConfig {
  if (!isObject(config)) return false;
  if (!isString(config.teamId)) return false;
  if (!isString(config.teamName)) return false;
  if (!isArray(config.stateConfigs)) return false;

  return true;
}
```

### Settings Migration

```typescript
export function migrateSettings(
  settings: any,
  fromVersion: string,
  toVersion: string
): PluginSettings {
  let migrated = { ...settings };

  // v1.x to v2.x - Multi-team support
  if (fromVersion.startsWith('1.') && toVersion.startsWith('2.')) {
    migrated = migrateToMultiTeam(migrated);
  }

  // v2.x to v3.x - Webhook support
  if (fromVersion.startsWith('2.') && toVersion.startsWith('3.')) {
    migrated = addWebhookConfig(migrated);
  }

  return mergeWithDefaults(migrated);
}
```

## 🎯 Configuration Patterns

### Type-Safe Access

```typescript
// Type-safe settings access
class SettingsManager {
  private settings: PluginSettings;

  getTeamConfig(teamId: string): TeamConfig | undefined {
    return this.settings.teamConfigs[teamId];
  }

  getSyncField<K extends keyof SyncFieldConfig>(
    field: K
  ): SyncFieldConfig[K] {
    return this.settings.syncFields[field];
  }

  updateTeamConfig(
    teamId: string,
    update: Partial<TeamConfig>
  ): void {
    this.settings.teamConfigs[teamId] = {
      ...this.settings.teamConfigs[teamId],
      ...update
    };
  }
}
```

### Configuration Builders

```typescript
class ConfigBuilder {
  private config: Partial<PluginSettings> = {};

  withApiKey(key: string): this {
    this.config.apiKey = key;
    return this;
  }

  withTeam(team: TeamConfig): this {
    if (!this.config.teamConfigs) {
      this.config.teamConfigs = {};
    }
    this.config.teamConfigs[team.teamId] = team;
    return this;
  }

  withSyncFields(fields: Partial<SyncFieldConfig>): this {
    this.config.syncFields = createSyncFieldConfig(fields);
    return this;
  }

  build(): PluginSettings {
    return mergeWithDefaults(this.config);
  }
}
```

## 🧪 Testing Configuration

### Unit Tests

```typescript
describe('Configuration', () => {
  it('should merge with defaults', () => {
    const partial = { apiKey: 'test-key' };
    const merged = mergeWithDefaults(partial);

    expect(merged.apiKey).toBe('test-key');
    expect(merged.pollingConfig.intervalMinutes).toBe(5);
  });

  it('should validate settings', () => {
    const valid = {
      apiKey: 'key',
      teamConfigs: {},
      ...DEFAULT_SETTINGS
    };

    expect(validateSettings(valid)).toBe(true);
    expect(validateSettings({})).toBe(false);
  });

  it('should migrate settings', () => {
    const v1Settings = {
      apiKey: 'key',
      teamId: 'team-1',
      teamName: 'Engineering'
    };

    const migrated = migrateSettings(v1Settings, '1.0.0', '2.0.0');
    expect(migrated.teamConfigs['team-1']).toBeDefined();
  });
});
```

## 📊 Configuration Examples

### Minimal Configuration

```json
{
  "apiKey": "lin_api_abc123",
  "teamConfigs": {
    "team_abc": {
      "teamId": "team_abc",
      "teamName": "Engineering",
      "enabled": true
    }
  }
}
```

### Full Configuration

```json
{
  "apiKey": "lin_api_abc123",
  "teamConfigs": {
    "team_abc": {
      "teamId": "team_abc",
      "teamName": "Engineering",
      "teamKey": "ENG",
      "enabled": true,
      "baseDirectory": "Linear/Engineering",
      "templateDirectory": "templates/engineering",
      "organizeByState": true,
      "createKanbanBoard": true,
      "kanbanBoardPath": "Linear/Engineering/TRACKER.md",
      "stateConfigs": [
        {
          "stateId": "state_1",
          "stateName": "Backlog",
          "stateType": "backlog",
          "folderName": "Backlog",
          "kanbanColumn": "Backlog"
        }
      ]
    }
  },
  "realTimeSync": true,
  "syncMode": {
    "type": "interval",
    "intervalMinutes": 15,
    "syncOnStartup": true
  },
  "syncFields": {
    "priority": true,
    "estimate": true,
    "dueDate": true,
    "assignee": true
  },
  "webhookConfig": {
    "enabled": true,
    "queueFilePath": ".webhooks.json",
    "processingInterval": 5
  }
}
```

## 🔮 Future Configuration

- [ ] Configuration profiles
- [ ] Environment-based configs
- [ ] Remote configuration
- [ ] Configuration versioning
- [ ] Encrypted sensitive data
- [ ] Configuration templates
- [ ] A/B testing configs

## 📚 Related Documentation

- [Settings UI](../settings/README.md)
- [Type Definitions](../types/README.md)
- [Main Plugin](../main.ts)
- [Architecture Overview](../README.md)