# Source Code Structure

This directory contains the complete source code for the Obsidian Linear Sync Plugin, organized following clean architecture principles with clear separation of concerns.

## 🏗️ Architecture Overview

The plugin follows a layered architecture pattern with dependency inversion, ensuring that business logic remains independent of external frameworks and services.

```mermaid
graph TB
    subgraph "Presentation Layer"
        UI[UI Components]
        Settings[Settings UI]
    end

    subgraph "Application Layer"
        UC[Use Cases]
        Main[Main Plugin Entry]
    end

    subgraph "Domain Layer"
        Sync[Sync Logic]
        Kanban[Kanban Logic]
        L2V[Linear to Vault]
    end

    subgraph "Infrastructure Layer"
        Infra[Event Management]
        Utils[Utilities]
    end

    subgraph "Adapters Layer"
        Linear[Linear API]
        Obsidian[Obsidian Vault]
    end

    UI --> Main
    Settings --> Main
    Main --> UC
    Main --> Sync
    UC --> Sync
    Sync --> L2V
    Sync --> Kanban
    L2V --> Linear
    L2V --> Obsidian
    Main --> Infra
    Infra --> Obsidian
```

## 📁 Directory Structure

### Core Layers

| Directory                                | Purpose                       | Key Responsibilities                                       |
| ---------------------------------------- | ----------------------------- | ---------------------------------------------------------- |
| **[adapters/](./adapters/)**             | External service integrations | Linear API client, Obsidian vault operations               |
| **[application/](./application/)**       | Application workflows         | Use cases, webhook processing                              |
| **[domain/](./domain/)**                 | Business logic                | Sync orchestration, kanban operations, data transformation |
| **[infrastructure/](./infrastructure/)** | Technical infrastructure      | Event handling, caching, debouncing                        |

### Support Modules

| Directory                    | Purpose                  | Key Contents                               |
| ---------------------------- | ------------------------ | ------------------------------------------ |
| **[config/](./config/)**     | Configuration management | Settings schemas, default configurations   |
| **[settings/](./settings/)** | Settings UI              | Plugin settings tab, team configuration UI |
| **[types/](./types/)**       | Type definitions         | TypeScript interfaces, type augmentations  |
| **[ui/](./ui/)**             | UI components            | Modals, dialogs, reusable components       |
| **[utils/](./utils/)**       | Utility functions        | Formatters, error handlers, integrations   |

## 🚀 Quick Start Guide

### Main Entry Point

- `main.ts` - Plugin initialization and service composition

### Key Services

1. **Sync Orchestration**
   - `domain/sync/sync-orchestrator.ts` - Central sync coordinator
   - `domain/sync/unified-change-detector.ts` - Change detection

2. **External Integrations**
   - `adapters/linear/linear-client.ts` - Linear API wrapper
   - `adapters/obsidian/vault-adapter.ts` - Vault operations

3. **Event Management**
   - `infrastructure/obsidian/vault-event-manager.ts` - Centralized event handling

## 🔄 Data Flow

```mermaid
sequenceDiagram
    participant User
    participant Plugin
    participant Linear
    participant Vault

    User->>Plugin: Trigger Sync
    Plugin->>Linear: Fetch Issues
    Linear-->>Plugin: Issue Data
    Plugin->>Plugin: Transform Data
    Plugin->>Vault: Create/Update Notes
    Vault-->>Plugin: Success
    Plugin-->>User: Sync Complete
```

## 🎯 Design Principles

1. **Dependency Inversion** - High-level modules don't depend on low-level modules
2. **Single Responsibility** - Each class has one reason to change
3. **Interface Segregation** - Clients shouldn't depend on interfaces they don't use
4. **Separation of Concerns** - Business logic isolated from frameworks
5. **Clean Architecture** - Dependencies point inward toward the domain

## 🔧 Development Guidelines

### Adding New Features

1. **Domain Logic** - Add to `domain/` if it's business logic
2. **External Services** - Create adapters in `adapters/`
3. **UI Components** - Place in `ui/` or `ui/components/`
4. **Configuration** - Update `config/settings.ts`
5. **Types** - Define in `types/` directory

### Code Organization

- Services use constructor dependency injection
- Async/await patterns for all asynchronous operations
- Error handling with discriminated unions (`types/errors.ts`)
- Caching implemented at the adapter layer

## 📚 Further Reading

- [Adapters Documentation](./adapters/README.md) - External service integrations
- [Domain Documentation](./domain/README.md) - Business logic and rules
- [Infrastructure Documentation](./infrastructure/README.md) - Technical infrastructure
- [Type System](./types/README.md) - TypeScript type definitions

## 🧪 Testing

Test files should mirror the source structure and use the `.test.ts` extension. Tests are located in the `tests/` directory at the project root.

## 📝 License

Part of the Obsidian Linear Sync Plugin project. See root LICENSE file for details.

