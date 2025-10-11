# Development Guide

> **Complete guide for developing and extending the Obsidian Linear Sync Plugin**

## 📋 Overview

This guide covers setting up a development environment, understanding the codebase, testing, and contributing to the Linear Sync Plugin.

## 🚀 Development Setup

### Prerequisites

- **Node.js** 16+ and npm/pnpm
- **Obsidian** installed locally
- **Git** for version control
- **Linear account** with API access
- **Docker** (optional, for integration testing)

### Initial Setup

```bash
# 1. Clone the repository
git clone <repository-url>
cd docs/automation/plugins/obsidian-linear-sync

# 2. Create symlink to Obsidian plugins folder
# macOS
ln -s $(pwd) ~/Library/Mobile\ Documents/iCloud~md~obsidian/Documents/YourVault/.obsidian/plugins/obsidian-linear-sync

# Windows
mklink /D "%APPDATA%\obsidian\YourVault\.obsidian\plugins\obsidian-linear-sync" "%CD%"

# Linux
ln -s $(pwd) ~/.obsidian/YourVault/.obsidian/plugins/obsidian-linear-sync

# 3. Enable developer mode in Obsidian
# Settings → Community plugins → Turn off Safe mode

# 4. Reload Obsidian
# Cmd/Ctrl + R or restart the application
```

## 🏗️ Project Structure

```
obsidian-linear-sync/
├── main.js              # Main plugin code (1300+ lines)
├── manifest.json        # Plugin metadata
├── styles.css          # Plugin styles
├── data.json           # Configuration and settings
├── README.md           # User documentation
├── TEMPLATER-GUIDE.md  # Template configuration
├── API.md              # Technical API reference
├── INTEGRATION.md      # Automation integration
├── DEVELOPMENT.md      # This file
└── examples/           # Example files
```

### Code Organization

```javascript
// main.js structure
├── Constants
│   └── PHASE_MAPPING    // Phase to directory mappings
├── Services
│   ├── LinearApiService     // Linear API communication
│   ├── DirectorySyncService // File system operations
│   └── KanbanSyncService    // TRACKER.md management
├── Plugin Class
│   ├── onload()          // Plugin initialization
│   ├── Commands          // User commands
│   ├── Event Handlers    // File system events
│   └── Settings          // Configuration management
└── Settings Tab          // UI for plugin settings
```

## 💻 Development Workflow

### 1. Making Changes

```bash
# Create feature branch
git checkout -b feature/your-feature-name

# Make changes to main.js
# Test in Obsidian (Ctrl/Cmd + R to reload)

# Format code (if you have prettier)
npx prettier --write main.js

# Commit changes
git add .
git commit -m "feat: add your feature description"
```

### 2. Testing Plugin Changes

```javascript
// Add debug logging
console.log('[Linear Sync]', 'Debug message', data);

// Use Obsidian's console (Ctrl+Shift+I)
// Filter by "Linear Sync" for plugin logs

// Test with mock data
const mockIssue = {
  id: 'test-123',
  identifier: 'TEST-1',
  title: 'Test Issue',
  state: { name: 'In Progress' },
  description: 'Test description'
};

await this.directorySync.syncIssue(mockIssue);
```

### 3. Hot Reload Development

```javascript
// Add this to main.js for development
if (process.env.NODE_ENV === 'development') {
  // Watch for file changes
  this.registerInterval(
    window.setInterval(() => {
      console.log('[Linear Sync] Checking for updates...');
      // Auto-reload logic here
    }, 5000)
  );
}
```

## 🧪 Testing

### Unit Testing Setup

```javascript
// test/linearApiService.test.js
describe('LinearApiService', () => {
  let service;
  let mockPlugin;
  
  beforeEach(() => {
    mockPlugin = {
      settings: {
        apiKey: 'test-api-key'
      }
    };
    service = new LinearApiService(mockPlugin);
  });
  
  test('should cache API responses', async () => {
    // Mock fetch
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ data: { issues: [] } })
      })
    );
    
    await service.fetchAllIssues();
    await service.fetchAllIssues(); // Should use cache
    
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
```

### Integration Testing

```javascript
// test/integration.test.js
describe('Plugin Integration', () => {
  test('should sync Linear issue to vault', async () => {
    // 1. Create test issue in Linear
    const issue = await createTestIssue();
    
    // 2. Trigger sync
    await plugin.syncFromLinear();
    
    // 3. Verify file created
    const file = await app.vault.getAbstractFileByPath(
      `kanban/03-in-progress/${issue.identifier}/01-prd.md`
    );
    expect(file).toBeDefined();
    
    // 4. Cleanup
    await deleteTestIssue(issue.id);
  });
});
```

### Mock Linear API

```javascript
// test/mocks/linearApi.js
class MockLinearApi {
  constructor() {
    this.issues = new Map();
  }
  
  async query(query, variables) {
    // Parse query and return mock data
    if (query.includes('issues')) {
      return {
        issues: {
          nodes: Array.from(this.issues.values())
        }
      };
    }
  }
  
  addMockIssue(issue) {
    this.issues.set(issue.id, issue);
  }
}

// Use in tests
const mockApi = new MockLinearApi();
mockApi.addMockIssue({
  id: '123',
  identifier: 'ENG-123',
  title: 'Test Issue'
});
```

## 🔧 Common Development Tasks

### Adding a New Linear Field

```javascript
// 1. Update GraphQL query in LinearApiService
async fetchAllIssues() {
  const query = `
    query GetIssues {
      issues(first: 100) {
        nodes {
          id
          identifier
          title
          // Add new field here
          customField
        }
      }
    }
  `;
  // ...
}

// 2. Map field in DirectorySyncService
async syncIssue(issue) {
  const frontmatter = {
    linear_id: issue.id,
    linear_identifier: issue.identifier,
    // Add new field mapping
    linear_custom_field: issue.customField,
    // ...
  };
  // ...
}

// 3. Update template variables
const linearData = {
  id: issue.id,
  identifier: issue.identifier,
  // Add for template access
  customField: issue.customField,
  // ...
};
```

### Adding a New Phase

```javascript
// 1. Update PHASE_MAPPING constant
const PHASE_MAPPING = {
  // ...existing phases...
  "NewPhase": {
    directory: "07-new-phase",
    files: ["01-template.md"]
  }
};

// 2. Create template file
// templates/kanban-template/01-template.md

// 3. Update state mapping logic
function getPhaseForState(stateName) {
  switch(stateName.toLowerCase()) {
    // ...existing cases...
    case 'newstate':
      return 'NewPhase';
  }
}

// 4. Create directory
// docs/kanban/07-new-phase/
```

### Custom Command Implementation

```javascript
// Add new command in onload()
this.addCommand({
  id: 'custom-command',
  name: 'Custom Linear Sync Command',
  callback: async () => {
    try {
      new Notice('Executing custom command...');
      
      // Your custom logic here
      const issues = await this.linearApi.fetchAllIssues();
      const filtered = issues.filter(i => i.priority === 1);
      
      // Process filtered issues
      for (const issue of filtered) {
        await this.processUrgentIssue(issue);
      }
      
      new Notice(`Processed ${filtered.length} urgent issues`);
    } catch (error) {
      console.error('[Linear Sync] Custom command error:', error);
      new Notice('Custom command failed: ' + error.message);
    }
  }
});

// Implement the custom logic
async processUrgentIssue(issue) {
  // Add special handling for urgent issues
  const urgentPath = `kanban/urgent/${issue.identifier}`;
  await this.app.vault.createFolder(urgentPath);
  // ...
}
```

## 🎨 UI Development

### Settings Tab Enhancement

```javascript
class LinearSyncSettingTab extends PluginSettingTab {
  display() {
    const { containerEl } = this;
    containerEl.empty();
    
    // Add custom UI element
    new Setting(containerEl)
      .setName('Advanced Options')
      .setDesc('Configure advanced sync options')
      .addButton(button => button
        .setButtonText('Configure')
        .onClick(async () => {
          // Open modal or advanced settings
          const modal = new AdvancedSettingsModal(this.app);
          modal.open();
        })
      );
    
    // Add status indicator
    const statusDiv = containerEl.createDiv('linear-sync-status');
    this.updateStatus(statusDiv);
  }
  
  async updateStatus(container) {
    try {
      const states = await this.plugin.linearApi.fetchWorkflowStates();
      container.setText(`✅ Connected - ${states.length} states found`);
    } catch (error) {
      container.setText(`❌ Connection failed: ${error.message}`);
    }
  }
}
```

### Custom Modal

```javascript
class IssueCreationModal extends Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }
  
  onOpen() {
    const { contentEl } = this;
    
    contentEl.createEl('h2', { text: 'Create Linear Issue' });
    
    const form = contentEl.createEl('form');
    
    // Title input
    const titleInput = form.createEl('input', {
      type: 'text',
      placeholder: 'Issue title'
    });
    
    // Description textarea
    const descInput = form.createEl('textarea', {
      placeholder: 'Issue description'
    });
    
    // Submit button
    const submitBtn = form.createEl('button', {
      text: 'Create Issue'
    });
    
    submitBtn.onclick = async (e) => {
      e.preventDefault();
      await this.createIssue(titleInput.value, descInput.value);
      this.close();
    };
  }
  
  async createIssue(title, description) {
    const issue = await this.plugin.linearApi.createIssue({
      title,
      description,
      teamId: this.plugin.settings.teamId
    });
    new Notice(`Created issue: ${issue.identifier}`);
  }
}
```

## 🐛 Debugging

### Debug Configuration

```javascript
// Add debug mode to settings
interface LinearSyncSettings {
  // ...existing settings...
  debugMode: boolean;
  verboseLogging: boolean;
}

// Conditional logging
function debugLog(...args) {
  if (this.settings.debugMode) {
    console.log('[Linear Sync Debug]', ...args);
  }
}

// Performance monitoring
function measurePerformance(name, fn) {
  if (this.settings.debugMode) {
    console.time(name);
    const result = fn();
    console.timeEnd(name);
    return result;
  }
  return fn();
}
```

### Common Debugging Scenarios

```javascript
// 1. API Response Debugging
async query(query, variables) {
  const response = await fetch(/* ... */);
  const data = await response.json();
  
  if (this.settings.debugMode) {
    console.log('Query:', query);
    console.log('Variables:', variables);
    console.log('Response:', data);
  }
  
  return data;
}

// 2. File System Debugging
async syncIssue(issue) {
  console.group(`Syncing ${issue.identifier}`);
  console.log('Issue data:', issue);
  console.log('Target phase:', this.getPhaseForState(issue.state.name));
  console.log('Files to generate:', this.getFilesForPhase(phase));
  // ... sync logic ...
  console.groupEnd();
}

// 3. Event Handler Debugging
this.registerEvent(
  this.app.vault.on('rename', (file, oldPath) => {
    console.log('File renamed:', {
      from: oldPath,
      to: file.path,
      type: file.constructor.name
    });
    // ... handle rename ...
  })
);
```

## 📦 Building for Production

### Minification

```bash
# Install terser
npm install -g terser

# Minify main.js
terser main.js -o main.min.js --compress --mangle

# Update manifest.json to use minified version
```

### Version Bumping

```javascript
// scripts/bump-version.js
const fs = require('fs');

function bumpVersion(type = 'patch') {
  const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
  const [major, minor, patch] = manifest.version.split('.').map(Number);
  
  switch(type) {
    case 'major':
      manifest.version = `${major + 1}.0.0`;
      break;
    case 'minor':
      manifest.version = `${major}.${minor + 1}.0`;
      break;
    case 'patch':
      manifest.version = `${major}.${minor}.${patch + 1}`;
      break;
  }
  
  fs.writeFileSync('manifest.json', JSON.stringify(manifest, null, 2));
  console.log(`Version bumped to ${manifest.version}`);
}

bumpVersion(process.argv[2]);
```

## 🤝 Contributing

### Code Style

```javascript
// Follow these conventions:

// 1. Clear function names
async syncIssueToVault(issue) { /* ... */ }  // Good
async sync(i) { /* ... */ }                  // Bad

// 2. Error handling
try {
  await riskyOperation();
} catch (error) {
  console.error('[Linear Sync]', error);
  new Notice(`Operation failed: ${error.message}`);
  // Don't swallow errors silently
}

// 3. Comments for complex logic
// Calculate the phase based on Linear state and custom rules
const phase = this.getPhaseForState(issue.state.name);

// 4. Consistent async/await
async function doWork() {
  const result = await asyncOperation();  // Good
  return result;
}
```

### Pull Request Guidelines

1. **Branch naming**: `feature/description` or `fix/issue-description`
2. **Commit messages**: Use conventional commits
   - `feat: add new feature`
   - `fix: resolve bug`
   - `docs: update documentation`
   - `refactor: improve code structure`
3. **Testing**: Include test cases for new features
4. **Documentation**: Update relevant .md files
5. **Backwards compatibility**: Don't break existing configurations

## 📚 Resources

### Obsidian Development

- [Obsidian Plugin API](https://github.com/obsidianmd/obsidian-api)
- [Sample Plugin](https://github.com/obsidianmd/obsidian-sample-plugin)
- [Plugin Developer Docs](https://marcus.se.net/obsidian-plugin-docs/)

### Linear API

- [Linear GraphQL Explorer](https://studio.apollographql.com/public/Linear-API/explorer)
- [Linear API Docs](https://developers.linear.app/docs)
- [Webhook Events](https://developers.linear.app/docs/graphql/webhooks)

### Tools

- [GraphQL Playground](https://github.com/graphql/graphql-playground)
- [Obsidian Plugin Debugger](https://github.com/pjeby/hot-reload)

---

*Last Updated: 2024-08-29 | Development Guide v1.0.0*