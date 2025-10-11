# Obsidian Infrastructure

Obsidian-specific technical infrastructure for event management, write tracking, and content change detection.

## 📄 Files

| File | Purpose |
|------|---------|
| `vault-event-manager.ts` | Centralized vault event handling system |
| `write-tracker.ts` | Track plugin-initiated writes to prevent loops |
| `content-hash-service.ts` | Content hashing for change detection |

## 🎯 Purpose

This infrastructure provides:
- Centralized event management for vault changes
- Prevention of sync loops through write tracking
- Efficient change detection via content hashing
- Debouncing and throttling of events
- Team-based event routing

## 🔄 Event Management System

### Vault Event Manager

Central hub for all vault events:

```typescript
export class VaultEventManager {
  // Register team-specific handlers
  registerTeamHandlers(
    teamId: string,
    handlers: {
      fileChangeHandler?: FileChangeHandler;
      kanbanChangeHandler?: KanbanChangeHandler;
    }
  ): void;

  // Start/stop event watching
  start(): void;
  stop(): void;

  // Mark files written by plugin
  markPluginWrite(filePath: string): void;
}
```

### Event Flow

```mermaid
sequenceDiagram
    participant Vault
    participant EventManager
    participant WriteTracker
    participant Debouncer
    participant Handler

    Vault->>EventManager: File modified
    EventManager->>WriteTracker: Check if plugin write
    alt Plugin write
        WriteTracker-->>EventManager: Skip (plugin wrote)
    else User write
        EventManager->>Debouncer: Debounce event
        Debouncer->>Handler: Execute handler (after delay)
    end
```

### Event Types

| Event | Trigger | Handler |
|-------|---------|---------|
| `metadataCache.changed` | Frontmatter modified | `fileChangeHandler` |
| `vault.modify` | File content changed | `kanbanChangeHandler` (for .md files) |
| `vault.create` | New file created | `fileChangeHandler` |
| `vault.delete` | File deleted | Cleanup handler |
| `vault.rename` | File moved/renamed | Path update handler |

## 🔒 Write Tracking

### PluginWriteTracker

Prevents infinite sync loops:

```typescript
export class PluginWriteTracker {
  private writeMap = new Map<string, number>();

  markWrite(filePath: string): void {
    this.writeMap.set(filePath, Date.now());
  }

  wasRecentlyWritten(filePath: string): boolean {
    const writeTime = this.writeMap.get(filePath);
    if (!writeTime) return false;

    const elapsed = Date.now() - writeTime;
    return elapsed < this.ttl;
  }

  clear(): void {
    this.writeMap.clear();
  }
}
```

### Write Tracking Flow

```mermaid
graph LR
    A[Plugin writes file] --> B[Mark in tracker]
    B --> C[File change event]
    C --> D{Check tracker}
    D -->|Recent write| E[Ignore event]
    D -->|No recent write| F[Process change]
    F --> G[Sync to Linear]
```

### TTL Configuration

```typescript
const WRITE_TTL = 2000; // 2 seconds
// After 2 seconds, the write is considered "stale"
// and new changes will be processed
```

## 🔍 Content Hash Service

### ContentHashCache

Efficient change detection using hashing:

```typescript
export class ContentHashCache {
  private cache = new Map<string, string>();

  hasChanged(path: string, content: string): boolean {
    const newHash = this.computeHash(content);
    const oldHash = this.cache.get(path);

    if (oldHash === newHash) {
      return false; // No change
    }

    this.cache.set(path, newHash);
    return true; // Changed
  }

  private computeHash(content: string): string {
    // SHA-256 hash implementation
    return crypto.createHash('sha256')
      .update(content)
      .digest('hex');
  }
}
```

### Hash-Based Change Detection

```mermaid
flowchart TD
    A[File Modified Event] --> B[Read Content]
    B --> C[Compute Hash]
    C --> D{Compare with Cache}
    D -->|Same Hash| E[No Action]
    D -->|Different Hash| F[Process Change]
    F --> G[Update Cache]
```

## ⏱️ Debouncing

### DebounceMap

Prevents rapid repeated processing:

```typescript
export class DebounceMap {
  private timers = new Map<string, NodeJS.Timeout>();

  debounce(
    key: string,
    callback: () => void,
    delay: number = 1000
  ): void {
    // Cancel existing timer
    const existing = this.timers.get(key);
    if (existing) {
      clearTimeout(existing);
    }

    // Set new timer
    const timer = setTimeout(() => {
      this.timers.delete(key);
      callback();
    }, delay);

    this.timers.set(key, timer);
  }

  cancelAll(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers.clear();
  }
}
```

### Debounce Scenarios

| Scenario | Delay | Purpose |
|----------|-------|---------|
| Metadata change | 1000ms | Wait for multiple edits |
| Kanban change | 1000ms | Wait for card drag completion |
| Bulk operations | 2000ms | Process after batch complete |

## 🎯 Team-Based Routing

### Team Handler Registration

```typescript
interface TeamHandlers {
  teamId: string;
  fileChangeHandler?: (file: TFile, teamId: string) => Promise<void>;
  kanbanChangeHandler?: (file: TFile, teamId: string) => Promise<void>;
}

// Register handlers for a team
eventManager.registerTeamHandlers('team-engineering', {
  fileChangeHandler: async (file, teamId) => {
    // Handle file changes for engineering team
  },
  kanbanChangeHandler: async (file, teamId) => {
    // Handle kanban changes for engineering team
  }
});
```

### File-to-Team Mapping

```typescript
private findTeamForFile(filePath: string): string | null {
  // Check folder structure
  if (filePath.startsWith('Engineering/')) {
    return 'team-engineering';
  }
  if (filePath.startsWith('Design/')) {
    return 'team-design';
  }

  // Check metadata
  const cache = this.app.metadataCache.getFileCache(file);
  return cache?.frontmatter?.team_id || null;
}
```

## 🧪 Testing

### Event Manager Testing

```typescript
describe('VaultEventManager', () => {
  it('should debounce rapid changes', async () => {
    const handler = jest.fn();
    manager.registerTeamHandlers('team-1', {
      fileChangeHandler: handler
    });

    // Trigger rapid changes
    await manager.handleMetadataChange(file);
    await manager.handleMetadataChange(file);
    await manager.handleMetadataChange(file);

    // Wait for debounce
    await sleep(1100);

    // Should only call once
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
```

### Write Tracker Testing

```typescript
describe('PluginWriteTracker', () => {
  it('should track recent writes', () => {
    const tracker = new PluginWriteTracker(1000);

    tracker.markWrite('file.md');
    expect(tracker.wasRecentlyWritten('file.md')).toBe(true);

    // After TTL
    jest.advanceTimersByTime(1100);
    expect(tracker.wasRecentlyWritten('file.md')).toBe(false);
  });
});
```

## 📈 Performance Optimization

### Event Batching
```typescript
// Batch multiple events for efficiency
const eventBatch: Event[] = [];
const BATCH_TIMEOUT = 100;

function batchEvent(event: Event) {
  eventBatch.push(event);

  if (batchTimer) clearTimeout(batchTimer);
  batchTimer = setTimeout(processBatch, BATCH_TIMEOUT);
}

function processBatch() {
  const events = [...eventBatch];
  eventBatch.length = 0;
  processEvents(events);
}
```

### Memory Management
- Clear old entries from write tracker
- Limit hash cache size
- Cancel timers on cleanup

## 🔮 Future Enhancements

- [ ] Event priority queue
- [ ] Event replay for debugging
- [ ] Performance metrics collection
- [ ] Event filtering rules
- [ ] Custom event types
- [ ] Event persistence

## 📚 Related Documentation

- [Parent: Infrastructure](../README.md)
- [Vault Adapter](../../adapters/obsidian/README.md)
- [Sync Orchestrator](../../domain/sync/README.md)
- [Main Plugin](../../main.ts)