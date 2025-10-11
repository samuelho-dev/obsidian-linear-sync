# Settings UI

Plugin settings interface for configuring the Linear Sync plugin.

## 📄 Files

| File | Purpose |
|------|---------|
| `linear-sync-setting-tab.ts` | Main settings tab with all configuration options |
| `team-settings-tab.ts` | Team-specific configuration interface |

## 🎯 Purpose

The settings UI provides:
- Plugin configuration interface
- Team management
- API key setup
- Sync options configuration
- Field mapping controls
- Webhook settings

## 🏗️ Settings Architecture

```mermaid
graph TB
    subgraph "Settings Tab"
        MainTab[Main Settings Tab]
        TeamTab[Team Settings]
    end

    subgraph "Configuration Sections"
        API[API Configuration]
        Teams[Team Management]
        Sync[Sync Options]
        Fields[Field Mappings]
        Webhooks[Webhook Config]
    end

    subgraph "Storage"
        Settings[Plugin Settings]
    end

    MainTab --> API
    MainTab --> Teams
    MainTab --> Sync
    MainTab --> Fields
    MainTab --> Webhooks
    Teams --> TeamTab
    API --> Settings
    Teams --> Settings
    Sync --> Settings
```

## 📋 Main Settings Tab

### Structure

```typescript
export class LinearSyncSettingTab extends PluginSettingTab {
  plugin: LinearSyncPlugin;

  constructor(app: App, plugin: LinearSyncPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    // Add sections
    this.addAPISection(containerEl);
    this.addTeamSection(containerEl);
    this.addSyncSection(containerEl);
    this.addFieldsSection(containerEl);
    this.addWebhookSection(containerEl);
    this.addAdvancedSection(containerEl);
  }
}
```

### API Configuration Section

```typescript
private addAPISection(containerEl: HTMLElement) {
  containerEl.createEl('h2', { text: 'Linear API Configuration' });

  new Setting(containerEl)
    .setName('API Key')
    .setDesc('Your Linear API key (found in Linear settings)')
    .addText(text => text
      .setPlaceholder('lin_api_...')
      .setValue(this.plugin.settings.apiKey)
      .onChange(async (value) => {
        this.plugin.settings.apiKey = value;
        await this.plugin.saveSettings();
      }))
    .addButton(button => button
      .setButtonText('Test Connection')
      .onClick(async () => {
        await this.testAPIConnection();
      }));
}
```

### Team Management Section

```typescript
private addTeamSection(containerEl: HTMLElement) {
  containerEl.createEl('h2', { text: 'Team Configuration' });

  // Team list
  const teamsContainer = containerEl.createDiv('teams-container');

  for (const [teamId, config] of Object.entries(this.plugin.settings.teamConfigs)) {
    this.createTeamItem(teamsContainer, teamId, config);
  }

  // Add team button
  new Setting(containerEl)
    .addButton(button => button
      .setButtonText('Add Team')
      .setCta()
      .onClick(() => this.addNewTeam()));
}
```

### Sync Options Section

```typescript
private addSyncSection(containerEl: HTMLElement) {
  containerEl.createEl('h2', { text: 'Sync Options' });

  // Real-time sync
  new Setting(containerEl)
    .setName('Real-time Sync')
    .setDesc('Automatically sync changes between Linear and Obsidian')
    .addToggle(toggle => toggle
      .setValue(this.plugin.settings.realTimeSync)
      .onChange(async (value) => {
        this.plugin.settings.realTimeSync = value;
        await this.plugin.saveSettings();
        this.plugin.setupAutoSync();
      }));

  // Polling interval (only shown when syncMethod is 'polling')
  if (this.plugin.settings.syncMethod === 'polling') {
    new Setting(containerEl)
      .setName('Polling Interval')
      .setDesc('How often to check for updates (in minutes)')
      .addSlider(slider => slider
        .setLimits(1, 60, 1)
        .setValue(this.plugin.settings.pollingConfig.intervalMinutes)
        .setDynamicTooltip()
        .onChange(async (value) => {
          this.plugin.settings.pollingConfig.intervalMinutes = value;
          await this.plugin.saveSettings();
        }));
  }
}
```

## 👥 Team Settings Tab

### Team Configuration

```typescript
export class TeamSettingsTab {
  constructor(
    private containerEl: HTMLElement,
    private teamConfig: TeamConfig,
    private plugin: LinearSyncPlugin
  ) {}

  display() {
    this.addBasicSettings();
    this.addFolderSettings();
    this.addTemplateSettings();
    this.addStateMapping();
  }

  private addStateMapping() {
    const container = this.containerEl.createDiv('state-mapping');

    container.createEl('h3', { text: 'State Mapping' });

    // Create mapping for each Linear state
    for (const state of this.availableStates) {
      new Setting(container)
        .setName(state.name)
        .setDesc(`Map to folder:`)
        .addDropdown(dropdown => {
          dropdown
            .addOptions(this.getFolderOptions())
            .setValue(this.getMapping(state.id))
            .onChange(folder => {
              this.updateStateMapping(state.id, folder);
            });
        });
    }
  }
}
```

### Folder Configuration

```typescript
private addFolderSettings() {
  new Setting(this.containerEl)
    .setName('Base Directory')
    .setDesc('Root folder for this team\'s issues')
    .addText(text => {
      const folderSuggest = new FolderSuggest(this.app, text.inputEl);
      text
        .setValue(this.teamConfig.baseDirectory)
        .onChange(async (value) => {
          this.teamConfig.baseDirectory = value;
          await this.saveTeamConfig();
        });
    });

  new Setting(this.containerEl)
    .setName('Organize by State')
    .setDesc('Create subfolders for each workflow state')
    .addToggle(toggle => toggle
      .setValue(this.teamConfig.organizeByState)
      .onChange(async (value) => {
        this.teamConfig.organizeByState = value;
        await this.saveTeamConfig();
      }));
}
```

## 🎨 Field Mapping Configuration

### Sync Fields

```typescript
private addFieldsSection(containerEl: HTMLElement) {
  containerEl.createEl('h2', { text: 'Field Sync Configuration' });

  const fields = [
    { key: 'priority', name: 'Priority', desc: 'Sync issue priority' },
    { key: 'estimate', name: 'Estimate', desc: 'Sync point estimates' },
    { key: 'dueDate', name: 'Due Date', desc: 'Sync due dates' },
    { key: 'assignee', name: 'Assignee', desc: 'Sync assignee information' },
    { key: 'labels', name: 'Labels', desc: 'Sync issue labels' },
    { key: 'project', name: 'Project', desc: 'Sync project information' }
  ];

  for (const field of fields) {
    new Setting(containerEl)
      .setName(field.name)
      .setDesc(field.desc)
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.syncFields[field.key])
        .onChange(async (value) => {
          this.plugin.settings.syncFields[field.key] = value;
          await this.plugin.saveSettings();
        }));
  }
}
```

## 🔔 Webhook Configuration

```typescript
private addWebhookSection(containerEl: HTMLElement) {
  containerEl.createEl('h2', { text: 'Webhook Configuration' });

  new Setting(containerEl)
    .setName('Enable Webhooks')
    .setDesc('Process real-time updates from Linear')
    .addToggle(toggle => toggle
      .setValue(this.plugin.settings.webhookConfig.enabled)
      .onChange(async (value) => {
        this.plugin.settings.webhookConfig.enabled = value;
        await this.plugin.saveSettings();
        this.plugin.setupWebhookProcessor();
      }));

  new Setting(containerEl)
    .setName('Queue File Path')
    .setDesc('Path to webhook queue file')
    .addText(text => text
      .setValue(this.plugin.settings.webhookConfig.queueFilePath)
      .onChange(async (value) => {
        this.plugin.settings.webhookConfig.queueFilePath = value;
        await this.plugin.saveSettings();
      }));
}
```

## 🎯 Settings Validation

### API Key Validation

```typescript
private async testAPIConnection(): Promise<boolean> {
  const button = this.containerEl.querySelector('.test-button');
  button?.addClass('loading');

  try {
    const client = new LinearClient(this.plugin.settings.apiKey);
    const teams = await client.fetchTeams();

    if (teams.length > 0) {
      new Notice('✅ Successfully connected to Linear!');
      return true;
    } else {
      new Notice('⚠️ Connected but no teams found');
      return false;
    }
  } catch (error) {
    new Notice(`❌ Connection failed: ${error.message}`);
    return false;
  } finally {
    button?.removeClass('loading');
  }
}
```

### Settings Migration

```typescript
private async migrateSettings(oldVersion: string, newVersion: string) {
  // v1 to v2 migration
  if (oldVersion < '2.0.0' && newVersion >= '2.0.0') {
    // Migrate single team to multi-team
    if (this.settings.teamId && !this.settings.teamConfigs) {
      this.settings.teamConfigs = {
        [this.settings.teamId]: {
          teamId: this.settings.teamId,
          teamName: this.settings.teamName,
          enabled: true,
          baseDirectory: this.settings.baseFolder
        }
      };
    }
  }

  await this.saveSettings();
}
```

## 🧪 Testing Settings

### Settings Tab Testing

```typescript
describe('LinearSyncSettingTab', () => {
  it('should save settings on change', async () => {
    const tab = new LinearSyncSettingTab(mockApp, mockPlugin);
    tab.display();

    const apiKeyInput = tab.containerEl.querySelector('.api-key-input');
    apiKeyInput.value = 'new-api-key';
    apiKeyInput.dispatchEvent(new Event('change'));

    expect(mockPlugin.settings.apiKey).toBe('new-api-key');
    expect(mockPlugin.saveSettings).toHaveBeenCalled();
  });
});
```

## 🎨 Settings Styling

```css
.linear-sync-settings {
  padding: 20px;
}

.linear-sync-settings h2 {
  margin-top: 30px;
  margin-bottom: 15px;
  border-bottom: 1px solid var(--background-modifier-border);
  padding-bottom: 5px;
}

.teams-container {
  margin: 15px 0;
  padding: 10px;
  border: 1px solid var(--background-modifier-border);
  border-radius: 5px;
}

.team-item {
  display: flex;
  align-items: center;
  padding: 8px;
  margin: 5px 0;
}

.team-item.enabled {
  background: var(--background-modifier-success-hover);
}

.state-mapping {
  margin: 20px 0;
  padding: 15px;
  background: var(--background-secondary);
  border-radius: 5px;
}
```

## 🔮 Future Enhancements

- [ ] Settings import/export
- [ ] Settings profiles
- [ ] Batch team configuration
- [ ] Visual state mapping
- [ ] Advanced field mapping
- [ ] Custom webhook endpoints
- [ ] Settings search
- [ ] Settings history/undo

## 📚 Related Documentation

- [Configuration Schema](../config/settings.ts)
- [UI Components](../ui/README.md)
- [Main Plugin](../main.ts)
- [Obsidian Settings API](https://docs.obsidian.md/Reference/TypeScript+API/PluginSettingTab)