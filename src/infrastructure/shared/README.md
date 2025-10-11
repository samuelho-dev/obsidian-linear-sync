# Shared Infrastructure

Reusable technical utilities and helpers that can be used across the application.

## 📄 Files

| File | Purpose |
|------|---------|
| `debouncer.ts` | General-purpose debouncing utility |

## 🎯 Purpose

Shared infrastructure provides:
- Common technical patterns
- Performance optimization utilities
- Resource management tools
- Cross-cutting utilities
- Framework-agnostic helpers

## ⏱️ Debouncer Utility

### DebounceMap

A map-based debouncer for handling multiple debounced operations:

```typescript
export class DebounceMap {
  private timers = new Map<string, NodeJS.Timeout>();

  constructor(private defaultDelay: number = 1000) {}

  debounce(
    key: string,
    callback: () => void | Promise<void>,
    delay?: number
  ): void;

  cancel(key: string): void;
  cancelAll(): void;

  isDebouncing(key: string): boolean;
  getActiveCount(): number;
}
```

### Usage Examples

#### Basic Debouncing

```typescript
const debouncer = new DebounceMap(500);

// Debounce file saves
function onFileChange(filePath: string) {
  debouncer.debounce(filePath, async () => {
    await saveFile(filePath);
  });
}

// Multiple rapid calls - only last one executes
onFileChange('note.md'); // Cancelled
onFileChange('note.md'); // Cancelled
onFileChange('note.md'); // Executes after 500ms
```

#### Multiple Operations

```typescript
const debouncer = new DebounceMap();

// Debounce different operations independently
debouncer.debounce('search', () => performSearch(), 300);
debouncer.debounce('save', () => saveDocument(), 1000);
debouncer.debounce('sync', () => syncData(), 2000);

// Each operation has its own timer
```

#### Cancellation

```typescript
// Cancel specific operation
debouncer.cancel('search');

// Cancel all pending operations
debouncer.cancelAll();

// Check if operation is pending
if (debouncer.isDebouncing('save')) {
  console.log('Save operation pending...');
}
```

### Implementation Details

```typescript
export class DebounceMap {
  private timers = new Map<string, NodeJS.Timeout>();

  debounce(
    key: string,
    callback: () => void | Promise<void>,
    delay: number = this.defaultDelay
  ): void {
    // Cancel existing timer for this key
    this.cancel(key);

    // Set new timer
    const timer = setTimeout(async () => {
      this.timers.delete(key);
      try {
        await callback();
      } catch (error) {
        console.error(`[Debouncer] Error in callback for ${key}:`, error);
      }
    }, delay);

    this.timers.set(key, timer);
  }

  cancel(key: string): void {
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
  }
}
```

## 🎯 Common Use Cases

### Search Debouncing

```typescript
class SearchService {
  private debouncer = new DebounceMap(300);

  onSearchInput(query: string) {
    this.debouncer.debounce('search', async () => {
      const results = await this.performSearch(query);
      this.displayResults(results);
    });
  }
}
```

### Auto-Save

```typescript
class AutoSaveService {
  private debouncer = new DebounceMap(2000);

  onDocumentChange(docId: string, content: string) {
    this.debouncer.debounce(`save-${docId}`, async () => {
      await this.saveDocument(docId, content);
      this.showSaveIndicator(docId);
    });
  }
}
```

### API Rate Limiting

```typescript
class ApiClient {
  private debouncer = new DebounceMap(100);

  async makeRequest(endpoint: string, data: any) {
    return new Promise((resolve, reject) => {
      this.debouncer.debounce(`api-${endpoint}`, async () => {
        try {
          const result = await fetch(endpoint, { body: data });
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });
    });
  }
}
```

## 📊 Performance Patterns

### Memory Management

```typescript
// Automatic cleanup of completed timers
debounce(key: string, callback: () => void, delay: number) {
  const timer = setTimeout(() => {
    // Auto-remove from map after execution
    this.timers.delete(key);
    callback();
  }, delay);
}

// Periodic cleanup of stale entries
cleanupStale(maxAge: number = 60000) {
  const now = Date.now();
  for (const [key, timer] of this.timers.entries()) {
    if (now - timer.startTime > maxAge) {
      this.cancel(key);
    }
  }
}
```

### Resource Monitoring

```typescript
// Monitor debouncer usage
getStats() {
  return {
    activeTimers: this.timers.size,
    memoryUsage: this.estimateMemoryUsage(),
    oldestTimer: this.getOldestTimer()
  };
}

// Warn on excessive timers
if (this.timers.size > 1000) {
  console.warn('[Debouncer] High number of active timers:', this.timers.size);
}
```

## 🧪 Testing

### Unit Testing

```typescript
describe('DebounceMap', () => {
  jest.useFakeTimers();

  it('should debounce multiple calls', () => {
    const debouncer = new DebounceMap(1000);
    const callback = jest.fn();

    debouncer.debounce('test', callback);
    debouncer.debounce('test', callback);
    debouncer.debounce('test', callback);

    expect(callback).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1000);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should handle different keys independently', () => {
    const debouncer = new DebounceMap(500);
    const callback1 = jest.fn();
    const callback2 = jest.fn();

    debouncer.debounce('key1', callback1);
    debouncer.debounce('key2', callback2);

    jest.advanceTimersByTime(500);

    expect(callback1).toHaveBeenCalledTimes(1);
    expect(callback2).toHaveBeenCalledTimes(1);
  });

  it('should cancel specific timers', () => {
    const debouncer = new DebounceMap(1000);
    const callback = jest.fn();

    debouncer.debounce('test', callback);
    debouncer.cancel('test');

    jest.advanceTimersByTime(1000);

    expect(callback).not.toHaveBeenCalled();
  });
});
```

### Integration Testing

```typescript
it('should handle async callbacks', async () => {
  const debouncer = new DebounceMap(100);
  let result = 0;

  const asyncCallback = async () => {
    await sleep(50);
    result = 42;
  };

  debouncer.debounce('async', asyncCallback);
  await sleep(200); // Wait for debounce + async operation

  expect(result).toBe(42);
});
```

## 🔮 Future Utilities

Potential additions to shared infrastructure:

- [ ] **RateLimiter** - Token bucket or sliding window
- [ ] **RetryManager** - Exponential backoff retry logic
- [ ] **CacheManager** - LRU cache implementation
- [ ] **EventBus** - Pub/sub event system
- [ ] **ObjectPool** - Resource pooling
- [ ] **CircuitBreaker** - Fault tolerance pattern
- [ ] **Throttle** - Complement to debounce
- [ ] **Queue** - Priority queue implementation
- [ ] **Mutex** - Async mutual exclusion
- [ ] **Semaphore** - Resource access control

## 📈 Best Practices

### When to Use Debouncing

| Scenario | Recommended Delay | Reason |
|----------|------------------|--------|
| Search input | 300-500ms | Wait for user to finish typing |
| Auto-save | 1000-3000ms | Batch multiple edits |
| Window resize | 150-300ms | Avoid excessive recalculation |
| API requests | 100-200ms | Prevent request spam |
| File watching | 500-1000ms | Handle multiple file events |

### When NOT to Use Debouncing

- Critical user actions (save button click)
- Security operations (logout)
- Real-time features (chat messages)
- Payment transactions
- Error reporting

## 📚 Related Documentation

- [Parent: Infrastructure](../README.md)
- [Vault Event Manager](../obsidian/vault-event-manager.ts)
- [Architecture Overview](../../README.md)