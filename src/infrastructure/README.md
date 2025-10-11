# Infrastructure Layer

Technical infrastructure and framework-specific implementations that support the application but are not part of the core business logic.

## 🎯 Purpose

The infrastructure layer provides:
- Framework-specific implementations
- Technical utilities and helpers
- Event management systems
- Performance optimization tools
- Cross-cutting concerns (caching, logging, etc.)

## 📁 Subdirectories

| Directory | Purpose | Key Components |
|-----------|---------|----------------|
| **[obsidian/](./obsidian/)** | Obsidian-specific infrastructure | Event management, write tracking, content hashing |
| **[shared/](./shared/)** | Shared technical utilities | Debouncing, rate limiting, general helpers |

## 🏗️ Infrastructure Architecture

```mermaid
graph TB
    subgraph "Application/Domain"
        APP[Application Logic]
    end

    subgraph "Infrastructure"
        subgraph "Obsidian Infrastructure"
            VEM[Vault Event Manager]
            WT[Write Tracker]
            CHS[Content Hash Service]
        end

        subgraph "Shared Infrastructure"
            DB[Debouncer]
            RL[Rate Limiter]
        end
    end

    subgraph "Framework"
        OBS[Obsidian API]
    end

    APP --> VEM
    APP --> DB
    VEM --> WT
    VEM --> CHS
    VEM --> OBS
    WT --> OBS
```

## 💡 Design Principles

### Separation of Concerns
Infrastructure code is separated from business logic:
- Technical implementations isolated in infrastructure
- Business logic remains framework-agnostic
- Clear interfaces between layers

### Framework Abstraction
```typescript
// Infrastructure provides abstraction
export class VaultEventManager {
  // Wraps Obsidian's event system
  start() {
    this.plugin.registerEvent(
      this.app.vault.on('modify', this.handleModify)
    );
  }
}

// Domain doesn't know about Obsidian
export class DomainService {
  onFileChange(handler: (file: File) => void) {
    // Uses abstraction, not framework directly
  }
}
```

## 🔧 Core Infrastructure Services

### Event Management
Centralized handling of all vault events:
- File modifications
- Metadata changes
- Folder operations
- Kanban board updates

### Write Tracking
Prevents sync loops by tracking plugin writes:
- Marks files written by plugin
- Ignores self-triggered events
- Time-based expiration

### Content Hashing
Efficient change detection:
- SHA-256 content hashing
- Cache for performance
- Comparison utilities

### Debouncing
Rate control for frequent operations:
- Configurable delays
- Operation coalescing
- Memory efficient

## 🚨 Cross-Cutting Concerns

### Logging
```typescript
export class Logger {
  private readonly prefix: string;

  log(message: string, ...args: any[]) {
    console.log(`[${this.prefix}] ${message}`, ...args);
  }

  error(message: string, error: unknown) {
    console.error(`[${this.prefix}] ${message}`, error);
  }
}
```

### Performance Monitoring
```typescript
export class PerformanceMonitor {
  measure<T>(name: string, operation: () => T): T {
    const start = performance.now();
    try {
      return operation();
    } finally {
      const duration = performance.now() - start;
      this.record(name, duration);
    }
  }
}
```

### Error Recovery
```typescript
export class CircuitBreaker {
  private failures = 0;
  private lastFailure?: Date;

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.isOpen()) {
      throw new CircuitOpenError();
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }
}
```

## 📊 Infrastructure Patterns

### Observer Pattern
Event management uses observer pattern:
```typescript
class EventManager {
  private handlers = new Map<string, Set<Handler>>();

  on(event: string, handler: Handler) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler);
  }

  emit(event: string, data: any) {
    const handlers = this.handlers.get(event);
    handlers?.forEach(h => h(data));
  }
}
```

### Singleton Pattern
Shared services use singleton:
```typescript
export class CacheService {
  private static instance?: CacheService;

  static getInstance(): CacheService {
    if (!this.instance) {
      this.instance = new CacheService();
    }
    return this.instance;
  }
}
```

### Strategy Pattern
Configurable behaviors:
```typescript
interface RateLimitStrategy {
  shouldAllow(key: string): boolean;
  recordAccess(key: string): void;
}

class TokenBucketStrategy implements RateLimitStrategy {
  // Implementation
}

class SlidingWindowStrategy implements RateLimitStrategy {
  // Implementation
}
```

## 🧪 Testing Infrastructure

### Mock Infrastructure
```typescript
export class MockEventManager extends VaultEventManager {
  private mockEvents: Event[] = [];

  emit(event: Event) {
    this.mockEvents.push(event);
    super.emit(event);
  }

  getEmittedEvents(): Event[] {
    return this.mockEvents;
  }
}
```

### Test Utilities
```typescript
export class TestInfrastructure {
  static async withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout')), timeoutMs)
    );
    return Promise.race([promise, timeout]);
  }
}
```

## 📈 Performance Considerations

### Memory Management
- Clear caches periodically
- Unsubscribe event handlers
- Use weak references where appropriate

### Resource Pooling
```typescript
class ConnectionPool {
  private available: Connection[] = [];
  private inUse = new Set<Connection>();

  async acquire(): Promise<Connection> {
    if (this.available.length > 0) {
      const conn = this.available.pop()!;
      this.inUse.add(conn);
      return conn;
    }
    return this.createNewConnection();
  }

  release(conn: Connection) {
    this.inUse.delete(conn);
    this.available.push(conn);
  }
}
```

## 🔮 Future Infrastructure

- [ ] Metrics collection system
- [ ] Distributed tracing
- [ ] Feature flags
- [ ] A/B testing framework
- [ ] Telemetry and analytics
- [ ] Background job queue

## 📚 Related Documentation

- [Obsidian Infrastructure](./obsidian/README.md)
- [Shared Infrastructure](./shared/README.md)
- [Architecture Overview](../README.md)
- [Domain Layer](../domain/README.md)