# Sync Orchestration Domain

Central orchestration for bidirectional synchronization between Linear and Obsidian, including change detection and conflict resolution.

## 📄 Files

| File | Purpose |
|------|---------|
| `sync-orchestrator.ts` | Main synchronization coordinator |
| `unified-change-detector.ts` | Consolidated change detection across all sources |

## 🎯 Purpose

The sync domain orchestrates the entire synchronization process:
- Coordinates bidirectional sync between Linear and Obsidian
- Detects changes from multiple sources (frontmatter, kanban, directories)
- Manages sync workflows (full, incremental)
- Handles conflict resolution
- Ensures data consistency

## 🔄 Sync Architecture

```mermaid
graph TB
    subgraph "Sync Orchestrator"
        SO[Main Orchestrator]
        FSync[Full Sync]
        ISync[Incremental Sync]
    end

    subgraph "Change Detection"
        UCD[Unified Change Detector]
        FM[Frontmatter Changes]
        KB[Kanban Changes]
        DIR[Directory Changes]
    end

    subgraph "Services"
        L2V[Linear to Vault]
        V2L[Vault to Linear]
    end

    SO --> FSync
    SO --> ISync
    SO --> UCD
    UCD --> FM
    UCD --> KB
    UCD --> DIR
    FSync --> L2V
    ISync --> L2V
    UCD --> V2L
```

## 📋 Core Components

### Sync Orchestrator

The main coordinator for all sync operations:

```typescript
export class SyncOrchestrator {
  // Full sync from Linear
  async fullSync(
    teamConfig: TeamConfig,
    syncFields: SyncFieldConfig
  ): Promise<SyncResult>;

  // Incremental sync for changes
  async incrementalSync(
    teamConfig: TeamConfig,
    syncFields: SyncFieldConfig,
    since: Date
  ): Promise<SyncResult>;

  // Handle vault changes
  async handleMetadataChange(
    file: TFile,
    teamConfig: TeamConfig,
    syncFields: SyncFieldConfig
  ): Promise<void>;

  // Handle kanban changes
  async handleKanbanChanges(
    changes: KanbanChange[],
    workflowStates: WorkflowState[]
  ): Promise<void>;
}
```

### Unified Change Detector

Detects all types of changes in a consolidated manner:

```typescript
export class UnifiedChangeDetector {
  // Detect frontmatter changes
  async detectFrontmatterChanges(
    metadata: Record<string, unknown>,
    issue: Issue,
    syncFields: SyncFieldConfig
  ): Promise<FieldChange[]>;

  // Detect kanban board changes
  detectKanbanChanges(
    oldContent: string,
    newContent: string
  ): KanbanChange[];

  // Detect directory changes
  detectDirectoryChange(
    oldPath: string,
    newPath: string
  ): DirectoryChange | null;
}
```

## 🔄 Sync Workflows

### Full Sync Flow

```mermaid
sequenceDiagram
    participant User
    participant Orchestrator
    participant Linear
    participant Vault

    User->>Orchestrator: Trigger full sync
    Orchestrator->>Linear: Fetch all issues
    Linear-->>Orchestrator: Issue list

    loop For each issue
        Orchestrator->>Orchestrator: Build metadata
        Orchestrator->>Orchestrator: Generate file
        Orchestrator->>Vault: Write/Update file
    end

    Orchestrator-->>User: Sync complete
```

### Incremental Sync Flow

```mermaid
sequenceDiagram
    participant Timer
    participant Orchestrator
    participant Linear
    participant Cache

    Timer->>Orchestrator: Trigger incremental sync
    Orchestrator->>Cache: Get last sync time
    Cache-->>Orchestrator: Timestamp
    Orchestrator->>Linear: Fetch changes since timestamp
    Linear-->>Orchestrator: Changed issues

    loop For changed issues
        Orchestrator->>Orchestrator: Process changes
        Orchestrator->>Vault: Update files
    end

    Orchestrator->>Cache: Update sync time
```

## 🔍 Change Detection

### Types of Changes

| Change Type | Source | Detection Method |
|-------------|--------|------------------|
| **Frontmatter** | Note metadata | Compare field values |
| **Kanban** | Board cards | Track card positions |
| **Directory** | File location | Monitor file moves |
| **Content** | Note body | Hash comparison |

### Change Detection Example

```typescript
// Frontmatter changes
const changes = await detector.detectFrontmatterChanges(
  currentMetadata,
  linearIssue,
  syncFields
);

// Result:
// [
//   { field: 'state', oldValue: 'Todo', newValue: 'In Progress' },
//   { field: 'priority', oldValue: 2, newValue: 1 }
// ]
```

### Kanban Change Detection

```typescript
// Detect card movements
const kanbanChanges = detector.detectKanbanChanges(
  oldBoardContent,
  newBoardContent
);

// Result:
// [
//   {
//     issueId: 'abc-123',
//     identifier: 'ENG-456',
//     fromColumn: 'Backlog',
//     toColumn: 'In Progress'
//   }
// ]
```

## 🚨 Conflict Resolution

### Conflict Scenarios

| Scenario | Resolution Strategy |
|----------|-------------------|
| Simultaneous edits | Last write wins |
| Deleted in Linear | Mark as archived in vault |
| Moved in both | Prefer Linear state |
| Template conflict | Use most specific |

### Conflict Prevention

```typescript
// Use timestamps to prevent conflicts
interface SyncMetadata {
  last_sync: string;        // ISO timestamp
  sync_hash: string;        // Content hash
  sync_source: 'linear' | 'vault';
  auto_sync: boolean;       // Enable/disable auto-sync
}
```

## 📊 Sync Results

### Result Structure

```typescript
interface SyncResult {
  issueCount: number;       // Total issues processed
  errors: string[];         // Error messages
  created: number;          // New files created
  updated: number;          // Files updated
  skipped: number;          // Files skipped
  duration: number;         // Time in milliseconds
}
```

### Error Handling

```typescript
try {
  const result = await orchestrator.fullSync(teamConfig, syncFields);
  if (result.errors.length > 0) {
    console.warn(`Sync completed with ${result.errors.length} errors`);
  }
} catch (error) {
  // Fatal sync error
  console.error('Sync failed:', error);
  throw new SyncFailedError(error);
}
```

## 🧪 Testing

### Orchestrator Testing

```typescript
describe('SyncOrchestrator', () => {
  it('should perform full sync', async () => {
    const result = await orchestrator.fullSync(
      mockTeamConfig,
      mockSyncFields
    );

    expect(result.issueCount).toBeGreaterThan(0);
    expect(result.errors).toHaveLength(0);
  });

  it('should handle incremental sync', async () => {
    const since = new Date(Date.now() - 3600000); // 1 hour ago
    const result = await orchestrator.incrementalSync(
      mockTeamConfig,
      mockSyncFields,
      since
    );

    expect(result.issueCount).toBeLessThan(totalIssues);
  });
});
```

### Change Detection Testing

```typescript
describe('UnifiedChangeDetector', () => {
  it('should detect all change types', () => {
    const detector = new UnifiedChangeDetector();

    // Test frontmatter changes
    const frontmatterChanges = detector.detectFrontmatterChanges(
      { linear_state: 'Done', priority: 1 },
      { state: { name: 'In Progress' }, priority: 2 },
      { priority: true }
    );
    expect(frontmatterChanges).toHaveLength(2);

    // Test kanban changes
    const kanbanChanges = detector.detectKanbanChanges(
      '## Backlog\n- [ ] [ENG-123]',
      '## In Progress\n- [ ] [ENG-123]'
    );
    expect(kanbanChanges).toHaveLength(1);
  });
});
```

## 📈 Performance Optimization

### Batching
- Process issues in batches of 20
- Batch file writes for efficiency
- Group API calls when possible

### Caching
- Cache issue data for 5 minutes
- Store parsed kanban boards
- Remember file locations

### Parallelization
```typescript
// Process batches in parallel
const results = await Promise.allSettled(
  batches.map(batch => this.processBatch(batch))
);
```

## 🔮 Future Enhancements

- [ ] Real-time sync via webhooks
- [ ] Selective field sync
- [ ] Sync history and rollback
- [ ] Merge conflict UI
- [ ] Sync analytics dashboard
- [ ] Two-way attachment sync

## 📚 Related Documentation

- [Parent: Domain Layer](../README.md)
- [Linear-to-Vault Domain](../linear-to-vault/README.md)
- [Kanban Domain](../kanban/README.md)
- [Linear Client](../../adapters/linear/README.md)
- [Vault Adapter](../../adapters/obsidian/README.md)