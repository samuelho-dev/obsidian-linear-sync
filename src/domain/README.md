# Domain Layer

Core business logic and rules, independent of frameworks and external services. This layer contains the heart of the application's functionality.

## 🎯 Purpose

The domain layer represents the core business logic that:
- Is independent of UI, databases, and frameworks
- Contains business rules and domain knowledge
- Defines entities, value objects, and domain services
- Implements core algorithms and calculations
- Remains stable despite infrastructure changes

## 📁 Subdirectories

| Directory | Purpose | Key Concepts |
|-----------|---------|--------------|
| **[kanban/](./kanban/)** | Kanban board operations | Board parsing, change detection, state mapping |
| **[linear-to-vault/](./linear-to-vault/)** | Linear → Obsidian sync | Issue transformation, file generation, templates |
| **[sync/](./sync/)** | Sync orchestration | Bidirectional sync, change detection, conflict resolution |

## 🏗️ Domain-Driven Design

```mermaid
graph TB
    subgraph "Bounded Context: Sync"
        SO[Sync Orchestrator]
        CD[Change Detector]
    end

    subgraph "Bounded Context: Linear-to-Vault"
        IG[Issue Generator]
        MB[Metadata Builder]
        TR[Template Resolver]
    end

    subgraph "Bounded Context: Kanban"
        KP[Kanban Parser]
        KC[Change Detector]
    end

    SO --> IG
    SO --> CD
    KC --> SO
    MB --> IG
    TR --> IG
```

## 💡 Core Concepts

### Entities
Objects with unique identity that persist over time:

```typescript
export class Issue {
  constructor(
    public readonly id: string,  // Identity
    public identifier: string,
    public title: string,
    public state: State
  ) {}

  changeState(newState: State): void {
    // Business rule: Can't move from Done to Todo
    if (this.state.isFinal && !newState.isFinal) {
      throw new InvalidStateTransition();
    }
    this.state = newState;
  }
}
```

### Value Objects
Immutable objects without identity:

```typescript
export class IssueIdentifier {
  constructor(
    public readonly teamKey: string,
    public readonly number: number
  ) {}

  toString(): string {
    return `${this.teamKey}-${this.number}`;
  }

  equals(other: IssueIdentifier): boolean {
    return this.teamKey === other.teamKey &&
           this.number === other.number;
  }
}
```

### Domain Services
Operations that don't belong to entities:

```typescript
export class SyncOrchestrator {
  async synchronize(
    source: IssueRepository,
    target: NoteRepository
  ): Promise<SyncResult> {
    const issues = await source.fetchAll();
    const changes = this.detectChanges(issues);
    return await this.applyChanges(changes, target);
  }
}
```

## 🔄 Business Rules

### Sync Rules
1. **Bidirectional Sync**: Changes flow both directions
2. **Conflict Resolution**: Newest change wins by default
3. **State Mapping**: Linear states map to folder structure
4. **Template Processing**: Issues rendered using templates

### Kanban Rules
1. **Column Mapping**: Columns map to workflow states
2. **Card Movement**: Moving cards updates issue state
3. **Board Structure**: Follows specific markdown format
4. **Change Detection**: Only user-initiated moves trigger sync

## 📋 Domain Operations

### Core Workflows

| Operation | Description | Domain Service |
|-----------|-------------|----------------|
| Full Sync | Sync all issues from Linear | `SyncOrchestrator` |
| Incremental Sync | Sync only changed issues | `SyncOrchestrator` |
| Generate Issue File | Create note from issue | `IssueFileGenerator` |
| Parse Kanban Board | Extract board structure | `KanbanParser` |
| Detect Changes | Find modifications | `UnifiedChangeDetector` |
| Apply Template | Render issue with template | `TemplateResolver` |

## 🚨 Domain Exceptions

```typescript
// Domain-specific exceptions
export class DomainException extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
  }
}

export class InvalidStateTransition extends DomainException {
  constructor(from: string, to: string) {
    super(`Cannot transition from ${from} to ${to}`, 'INVALID_TRANSITION');
  }
}

export class TemplateNotFound extends DomainException {
  constructor(templateName: string) {
    super(`Template ${templateName} not found`, 'TEMPLATE_NOT_FOUND');
  }
}
```

## 📊 Data Flow

```mermaid
sequenceDiagram
    participant External
    participant Domain
    participant Repository

    External->>Domain: Request sync
    Domain->>Repository: Fetch issues
    Repository-->>Domain: Issue data
    Domain->>Domain: Apply business rules
    Domain->>Domain: Generate files
    Domain->>Repository: Save notes
    Domain-->>External: Sync result
```

## 🧪 Testing Domain Logic

### Unit Testing
```typescript
describe('Issue', () => {
  it('should enforce state transition rules', () => {
    const issue = new Issue('1', 'ENG-123', 'Test', State.Done);

    expect(() => {
      issue.changeState(State.Todo);
    }).toThrow(InvalidStateTransition);
  });
});
```

### Domain Service Testing
```typescript
describe('SyncOrchestrator', () => {
  it('should detect changes correctly', async () => {
    const orchestrator = new SyncOrchestrator();
    const changes = await orchestrator.detectChanges(
      oldIssues,
      newIssues
    );

    expect(changes).toHaveLength(3);
    expect(changes[0].type).toBe('modified');
  });
});
```

## 🎯 Design Principles

### Separation of Concerns
- Domain logic is isolated from infrastructure
- No dependencies on external frameworks
- Pure business logic

### Ubiquitous Language
- Use business terms consistently
- Issue, State, Workflow, Sync, Template
- Avoid technical jargon in domain

### Persistence Ignorance
- Domain objects don't know about storage
- Repositories handle persistence
- Domain focuses on behavior

## 📈 Performance Patterns

### Lazy Loading
```typescript
class Issue {
  private _comments?: Comment[];

  get comments(): Promise<Comment[]> {
    if (!this._comments) {
      this._comments = await this.loadComments();
    }
    return this._comments;
  }
}
```

### Caching
```typescript
class MetadataBuilder {
  private cache = new Map<string, Metadata>();

  buildMetadata(issue: Issue): Metadata {
    if (this.cache.has(issue.id)) {
      return this.cache.get(issue.id);
    }
    // Build and cache
  }
}
```

## 🔗 Domain Boundaries

The domain layer should:
- ✅ Define business entities and rules
- ✅ Implement core algorithms
- ✅ Validate business constraints
- ❌ NOT access databases directly
- ❌ NOT depend on UI frameworks
- ❌ NOT handle HTTP requests

## 📚 Related Documentation

- [Kanban Domain](./kanban/README.md)
- [Linear-to-Vault Domain](./linear-to-vault/README.md)
- [Sync Domain](./sync/README.md)
- [Architecture Overview](../README.md)