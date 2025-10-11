# Adapters Layer

External service integrations following the Adapter pattern. This layer provides a clean interface between the business logic and external dependencies, ensuring that changes to external services don't affect the core domain.

## 🎯 Purpose

The adapters layer implements the **Dependency Inversion Principle** by providing abstractions for external services. This ensures:
- Business logic remains independent of external APIs
- Easy testing through mock implementations
- Consistent error handling across external services
- Ability to swap implementations without changing domain code

## 📁 Subdirectories

| Directory | Service | Purpose |
|-----------|---------|---------|
| **[linear/](./linear/)** | Linear API | Issue tracking integration with caching and retry logic |
| **[obsidian/](./obsidian/)** | Obsidian Vault | File system operations and vault management |

## 🏗️ Architecture Pattern

```mermaid
graph LR
    subgraph "Domain Layer"
        DS[Domain Service]
    end

    subgraph "Adapters Layer"
        AI[Adapter Interface]
        AC[Adapter Class]
    end

    subgraph "External Service"
        ES[External API/SDK]
    end

    DS -->|depends on| AI
    AC -->|implements| AI
    AC -->|wraps| ES
```

## 💡 Design Principles

### 1. Interface Segregation
Each adapter exposes only the methods needed by the domain, not the entire external API.

### 2. Error Translation
External errors are caught and translated into domain-specific error types.

### 3. Data Transformation
External data structures are transformed into domain entities at the adapter boundary.

### 4. Caching Strategy
Response caching is implemented at the adapter level to reduce external API calls.

## 🔧 Implementation Guidelines

### Creating a New Adapter

```typescript
// 1. Define the interface in the domain
export interface IssueRepository {
  fetchIssue(id: string): Promise<Issue>;
  updateIssue(id: string, data: UpdateData): Promise<void>;
}

// 2. Implement the adapter
export class LinearAdapter implements IssueRepository {
  constructor(private sdk: LinearSDK) {}

  async fetchIssue(id: string): Promise<Issue> {
    try {
      const response = await this.sdk.getIssue(id);
      return this.transformToDomainIssue(response);
    } catch (error) {
      throw new LinearApiError('Failed to fetch issue', error);
    }
  }
}
```

## 🔄 Current Adapters

### Linear Client (`linear/linear-client.ts`)
- **Purpose**: Wraps Linear SDK for issue tracking operations
- **Features**:
  - 5-minute response caching
  - Exponential backoff retry logic
  - Type-safe API operations
  - Error normalization

### Vault Adapter (`obsidian/vault-adapter.ts`)
- **Purpose**: Abstracts Obsidian vault file operations
- **Features**:
  - File CRUD operations
  - Folder management
  - Metadata handling
  - Atomic write operations

## 🚨 Error Handling

All adapters follow a consistent error handling pattern:

```typescript
try {
  // External API call
  const result = await externalService.operation();
  return this.transformResult(result);
} catch (error) {
  // Log original error for debugging
  console.error(`[AdapterName] Operation failed:`, error);

  // Throw domain-specific error
  throw new DomainSpecificError('User-friendly message', error);
}
```

## 🧪 Testing Adapters

Adapters should be tested with:
1. **Unit tests** - Mock the external SDK
2. **Integration tests** - Test against real service (when feasible)
3. **Error scenarios** - Test retry logic and error handling

## 📊 Performance Considerations

- **Caching**: Implement at adapter level, not in domain
- **Batching**: Group multiple operations when possible
- **Rate Limiting**: Respect external service limits
- **Connection Pooling**: Reuse connections for efficiency

## 🔗 Related Documentation

- [Linear Adapter Details](./linear/README.md)
- [Obsidian Adapter Details](./obsidian/README.md)
- [Domain Layer](../domain/README.md)
- [Error Types](../types/errors.ts)