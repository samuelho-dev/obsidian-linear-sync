# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Obsidian plugin providing automatic bidirectional synchronization between Linear issues and Obsidian vault with intelligent template-based file generation. Built with **modern TypeScript async/await patterns** and clean service architecture.

**Technology Stack**: TypeScript 5.9, Obsidian Plugin API, Linear SDK, esbuild bundler, Jest testing

## Architecture

### Service-Based Architecture

The plugin uses a clean service layer architecture with constructor dependency injection and standard async/await patterns. Services are loosely coupled and focus on single responsibilities.

**Core Architecture Pattern**:
```typescript
// Services are instantiated with their dependencies
class ServiceName {
  constructor(
    private readonly dependency: DependencyService
  ) {}

  async operation(): Promise<Result> {
    // Standard async/await pattern
    const data = await this.dependency.fetchData();
    return this.processData(data);
  }
}

// Plugin composes services in main.ts
this.linearClient = new LinearClient(settings.apiKey);
this.vault = new VaultAdapter(this.app);
this.syncOrchestrator = new SyncOrchestrator(
  this.linearClient,
  this.vault,
  config
);
```

### Core Services

Located in various directories:

**Adapters** (`src/adapters/`):
1. **LinearClient** (`linear/linear-client.ts`) - Linear SDK wrapper with caching and retry logic
2. **VaultAdapter** (`obsidian/vault-adapter.ts`) - Obsidian vault file operations

**Domain Services** (`src/domain/sync/`):
1. **SyncOrchestrator** - Orchestrates Linear → Obsidian sync workflow
2. **BidirectionalSyncService** - Handles Obsidian → Linear updates
3. **TemplateGenerationService** - Creates issue files from templates
4. **DirectorySyncService** - Manages state-based folder organization
5. **KanbanBoardService** - Generates TRACKER.md kanban boards
6. **WebhookQueueProcessor** - Processes webhook events from n8n queue

**Change Detectors** (`src/domain/sync/`):
1. **ObsidianChangeDetector** - Monitors vault file changes
2. **FrontmatterChangeDetector** - Detects metadata field changes
3. **KanbanChangeDetector** - Monitors TRACKER.md modifications
4. **ConflictResolver** - Resolves sync conflicts with configurable strategies

### Main Plugin Entry Point

**LinearSyncPlugin** (`src/main.ts`):
- Loads and persists settings from `data.json`
- Instantiates all services with proper dependencies
- Registers Command Palette commands
- Sets up auto-sync intervals
- Handles file system events reactively

### Type System

TypeScript types in `src/types/` and `src/config/`:
- `settings.ts` - Plugin settings schema with multi-team support
- `linear.ts` - Re-exports Linear SDK types
- `obsidian.ts` - Obsidian-specific type extensions
- `errors.ts` - Custom error types with discriminated unions
- `template-config.ts` - Template configuration types

**Important**: Uses official `@linear/sdk` types directly. No custom GraphQL schema definitions.

## Development

### Setup

```bash
# Install dependencies (using pnpm)
pnpm install

# Type check without building
pnpm typecheck

# Start development mode (auto-rebuild on file changes)
pnpm dev

# Build for production (includes typecheck)
pnpm build

# Run tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with coverage
pnpm test:coverage

# Lint code
pnpm lint

# Lint and auto-fix
pnpm lint:fix
```

**Build Process**: TypeScript source in `src/` is type-checked, then compiled and bundled to `main.js` via esbuild. Development mode (`pnpm dev`) watches for changes and auto-rebuilds.

**Important**: This project uses **pnpm** as the package manager (not npm/yarn). All commands should use `pnpm`.

### Testing

Uses **Jest** with `ts-jest` for unit tests:

```bash
# Run all tests
pnpm test

# Watch mode (re-run on changes)
pnpm test:watch

# Coverage report
pnpm test:coverage
```

**Test Structure**:
- Test files: `tests/**/*.test.ts`
- Mocks: `tests/__mocks__/obsidian.ts`
- Setup: `tests/setup.ts`
- Configuration: `jest.config.js`

### Development Workflow

1. Edit TypeScript files in `src/`
2. Development mode will auto-rebuild (or run `pnpm build` manually)
3. Create symlink to Obsidian vault:
   ```bash
   ln -s $(pwd) ~/Library/Mobile\ Documents/iCloud~md~obsidian/Documents/YourVault/.obsidian/plugins/obsidian-linear-sync
   ```
4. Reload Obsidian (Ctrl/Cmd + R)
5. Open Developer Console (Ctrl/Cmd + Shift + I) and filter by "Linear Sync"
6. Test via Command Palette commands

### Available Commands

Commands registered in `onload()` accessible via Command Palette (Cmd/Ctrl + P):

- **Sync from Linear** - Fetch issues and update vault (uses cache)
- **Force sync from Linear** - Clear cache and sync
- **Run Setup Wizard** - Configure plugin settings

## Critical Implementation Details

### Error Handling

Custom error hierarchy with discriminated unions:

```typescript
// Type-safe error handling with tagged unions
export type AppError =
  | LinearApiError
  | KanbanSyncError
  | DirectorySyncError
  | TemplateProcessingError;

// Each error has a _tag field for type discrimination
class LinearApiError extends LinearSyncError {
  readonly _tag = 'LinearApiError';
}

// Type guards for error checking
if (isErrorOfType(error, 'LinearApiError')) {
  // Handle Linear API errors
}
```

**Error Types** (`src/types/errors.ts`):
- `LinearApiError` - Linear API failures
- `VaultOperationError` - File system errors
- `TemplateProcessingError` - Template rendering errors
- `SyncConflictError` - Conflict resolution errors

### Async/Await Patterns

All asynchronous operations use standard promises:

```typescript
// Service methods return promises
async fetchAllIssues(): Promise<Issue[]> {
  try {
    const issues = await this.sdk.issues();
    return issues.nodes;
  } catch (error) {
    throw new LinearApiError('Failed to fetch issues', error);
  }
}

// Callers use await
const issues = await this.linearClient.fetchAllIssues();
```

### Caching Strategy

LinearClient implements manual caching with TTL:

```typescript
// 5-minute cache with manual invalidation
private readonly CACHE_TTL = 5 * 60 * 1000;
private cache = new Map<string, CacheEntry<unknown>>();

// Cache helper method
private async getCached<T>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T> {
  const cached = this.cache.get(key);
  if (cached && Date.now() < cached.expires) {
    return cached.data as T;
  }

  const data = await fetcher();
  this.cache.set(key, { data, expires: Date.now() + this.CACHE_TTL });
  return data;
}
```

Cache keys:
- `'all-issues'` - Complete issue list
- `'workflow-states'` - Workflow state definitions
- `'teams'` - Team configurations
- Manual cache invalidation via `clearCache()` method

### Settings Management

Settings are loaded at plugin startup and persisted on changes:

```typescript
// Load settings from data.json
async loadSettings() {
  const rawData = (await this.loadData()) as Partial<PluginSettings> | null;
  this.settings = mergeWithDefaults(rawData || {});
}

// Save settings (called by settings tab)
async saveSettings() {
  await this.saveData(this.settings);
}
```

**Settings Schema** (`src/config/settings.ts`):
- API configuration (apiKey)
- Multi-team configurations (teamConfigs)
- Sync configuration (syncInterval, realTimeSync)
- UI configuration (showStatusBar, showNotifications)
- Directory configuration (autoMoveDirectories, confirmMoves)

### Frontmatter Sync Fields

Critical frontmatter fields for bidirectional sync:

```yaml
linear_id: <uuid>           # Required for sync (Linear issue ID)
linear_identifier: ENG-123  # Issue key for reference
linear_state: "In Progress" # Triggers directory moves when changed
auto_sync: true             # Enables bidirectional sync
last_sync: <timestamp>      # Prevents sync loops
```

## Integration Points

### Linear SDK Integration

Uses official `@linear/sdk` package:
- GraphQL operations via LinearClient
- Standard async/await wrappers
- 5-minute response caching
- Exponential backoff retry logic

**Main Operations**:
- `fetchAllIssues()` - Get team issues with pagination
- `fetchWorkflowStates()` - Get state definitions
- `updateIssueState(issueId, stateId)` - Update issue state
- `fetchTeams()` - Get team configurations

### Templater Plugin (Optional)

If Templater is installed, templates can use Linear data:
- Template folder: configured per-team
- Linear data injected via custom variables
- Template syntax: Templater's standard format

### Automation Stack (Optional)

See INTEGRATION.md for details on:
- n8n workflows receiving Linear webhooks
- Webhook queue processing for real-time updates
- MCP servers for programmatic vault access

## Common Modification Patterns

### Adding a New Service

1. Create service class in appropriate directory:
   ```typescript
   export class MyService {
     constructor(
       private readonly dependency: DependencyService
     ) {}

     async doWork(): Promise<Result> {
       // implementation
     }
   }
   ```

2. Instantiate in `main.ts` with dependencies
3. Call service methods using `await`

### Adding a New Linear Field to Sync

1. Confirm field exists in `@linear/sdk` types
2. Update GraphQL query in `LinearClient.fetchAllIssues()`
3. Update frontmatter generation in `SyncOrchestrator.buildMetadata()`
4. Add field to template data in `TemplateGenerationService`

### Modifying Sync Behavior

Settings control sync behavior:
- `settings.syncInterval` - Minutes between auto-syncs
- `settings.realTimeSync` - Enable/disable auto-sync
- `settings.autoMoveDirectories` - Auto-move files on state change
- Per-team sync field configuration

## File Structure

```
obsidian-linear-sync-plugin/
├── src/                              # TypeScript source code
│   ├── main.ts                       # Main plugin entry point
│   ├── adapters/
│   │   ├── linear/
│   │   │   └── linear-client.ts     # Linear SDK wrapper
│   │   └── obsidian/
│   │       └── vault-adapter.ts     # Vault operations
│   ├── domain/
│   │   └── sync/                    # Sync domain logic
│   │       ├── sync-orchestrator.ts
│   │       ├── bidirectional-sync-service.ts
│   │       ├── template-generation-service.ts
│   │       ├── directory-sync-service.ts
│   │       ├── kanban-board-service.ts
│   │       ├── webhook-queue-processor.ts
│   │       ├── obsidian-change-detector.ts
│   │       ├── frontmatter-change-detector.ts
│   │       ├── kanban-change-detector.ts
│   │       └── conflict-resolver.ts
│   ├── settings/
│   │   ├── linear-sync-setting-tab.ts
│   │   └── team-settings-tab.ts
│   ├── ui/
│   │   ├── setup-wizard-modal.ts
│   │   ├── confirm-modal.ts
│   │   ├── text-input-modal.ts
│   │   └── components/
│   ├── config/
│   │   └── settings.ts              # Settings schema
│   ├── types/                       # TypeScript type definitions
│   │   ├── index.ts
│   │   ├── linear.ts                # Linear SDK type re-exports
│   │   ├── obsidian.ts              # Obsidian type extensions
│   │   ├── errors.ts                # Error types
│   │   └── template-config.ts
│   └── utils/
│       ├── templater-integration.ts
│       └── error-handling.ts
├── tests/                           # Jest test files
│   ├── __mocks__/
│   │   └── obsidian.ts              # Obsidian API mocks
│   ├── setup.ts                     # Test setup
│   └── *.test.ts                    # Test files
├── main.js                          # Compiled output (esbuild)
├── manifest.json                    # Plugin metadata
├── styles.css                       # Plugin UI styles
├── data.json                        # Persisted settings (gitignored)
├── package.json                     # Dependencies and scripts
├── pnpm-lock.yaml                   # pnpm lockfile
├── tsconfig.json                    # TypeScript configuration
├── jest.config.js                   # Jest configuration
├── esbuild.config.mjs               # Build configuration
├── eslint.config.mjs                # ESLint configuration
├── README.md                        # User documentation
├── API.md                           # Technical API reference
└── docs/                            # Additional documentation
    ├── DEVELOPMENT.md
    ├── INTEGRATION.md
    └── TEMPLATER-GUIDE.md
```

## Debugging

### Console Logging

Filter console by "Linear Sync" for plugin logs:

```typescript
console.log('[Linear Sync]', 'Debug message', data);
```

### Common Issues

- **No API Key Error**: Check `data.json` or run Setup Wizard
- **Type errors**: Ensure TypeScript 5.9+ and strict mode enabled
- **State not updating**: Check `linear_state` frontmatter and `auto_sync: true`
- **Files not syncing**: Verify file has `linear_id` in frontmatter
- **Async errors**: Check all promises are properly awaited

### Performance Tips

- Cache is automatically cleared on mutation operations
- Sync interval configurable (default 15 minutes)
- Real-time sync can be disabled for better performance
- Webhook integration reduces polling frequency
