# Type Definitions

TypeScript type definitions, interfaces, and type augmentations for the Linear Sync plugin.

## 📄 Files

| File | Purpose |
|------|---------|
| `index.ts` | Main type exports and common types |
| `linear.ts` | Linear API type re-exports and extensions |
| `obsidian.ts` | Obsidian-specific type extensions |
| `errors.ts` | Error type hierarchy with discriminated unions |
| `linear-sdk-augmentation.d.ts` | Linear SDK type augmentations |
| `obsidian-extensions.d.ts` | Obsidian API type extensions |

## 🎯 Purpose

The types module provides:
- Centralized type definitions
- Type-safe error handling
- API type extensions
- Interface definitions
- Type guards and utilities
- Discriminated unions for exhaustive checking

## 🏗️ Type Architecture

```mermaid
graph TB
    subgraph "External Types"
        Linear[Linear SDK Types]
        Obsidian[Obsidian API Types]
    end

    subgraph "Plugin Types"
        Common[Common Types]
        Errors[Error Types]
        Extensions[Type Extensions]
    end

    subgraph "Domain Types"
        Domain[Domain Models]
    end

    Linear --> Extensions
    Obsidian --> Extensions
    Extensions --> Common
    Common --> Domain
    Errors --> Domain
```

## 📋 Common Types

### Main Exports (`index.ts`)

```typescript
// Re-export all types for convenient importing
export * from './linear';
export * from './obsidian';
export * from './errors';

// Common utility types
export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;
export type AsyncResult<T> = Promise<T>;

// Generic result types
export type Result<T, E = Error> =
  | { success: true; data: T }
  | { success: false; error: E };

// Event types
export interface PluginEvent {
  type: string;
  timestamp: Date;
  data?: unknown;
}
```

## 🔗 Linear Types

### Linear API Types (`linear.ts`)

```typescript
// Re-export Linear SDK types
export type {
  Issue,
  User,
  Team,
  WorkflowState,
  Project,
  Cycle,
  Label,
  Comment,
  Attachment
} from '@linear/sdk';

// Extended Linear types
export interface LinearConfig {
  apiKey: string;
  workspaceId?: string;
  timeout?: number;
}

export interface IssueWithRelations extends Issue {
  team: Team;
  assignee?: User;
  state: WorkflowState;
  comments: Comment[];
  labels: Label[];
}

// Linear-specific enums
export enum IssuePriority {
  Urgent = 0,
  High = 1,
  Medium = 2,
  Low = 3,
  None = 4
}

export enum StateType {
  Backlog = 'backlog',
  Unstarted = 'unstarted',
  Started = 'started',
  Completed = 'completed',
  Canceled = 'canceled'
}
```

## 📝 Obsidian Types

### Obsidian Extensions (`obsidian.ts`)

```typescript
import { App, TFile, TFolder } from 'obsidian';

// Extended file types
export interface MarkdownFile extends TFile {
  extension: 'md';
}

export interface LinearNote extends MarkdownFile {
  frontmatter: LinearFrontmatter;
}

// Frontmatter types
export interface LinearFrontmatter {
  linear_id: string;
  linear_identifier: string;
  linear_url: string;
  linear_state: string;
  title: string;

  // Optional fields
  priority?: number;
  estimate?: number;
  due_date?: string;
  assignee_id?: string;
  assignee_name?: string;
  labels?: string[];

  // Sync metadata
  last_sync: string;
  auto_sync: boolean;
}

// Vault operations
export interface VaultOperations {
  read(file: TFile): Promise<string>;
  write(file: TFile, content: string): Promise<void>;
  create(path: string, content: string): Promise<TFile>;
  delete(file: TFile): Promise<void>;
  rename(file: TFile, newPath: string): Promise<void>;
}
```

## 🚨 Error Types

### Error Hierarchy (`errors.ts`)

```typescript
// Base error class
export abstract class LinearSyncError extends Error {
  abstract readonly _tag: string;

  constructor(
    message: string,
    public readonly cause?: unknown,
    public readonly recoverable: boolean = false
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

// Discriminated union of all errors
export type AppError =
  | LinearApiError
  | VaultOperationError
  | SyncConflictError
  | TemplateProcessingError
  | ValidationError
  | NetworkError;

// Specific error types
export class LinearApiError extends LinearSyncError {
  readonly _tag = 'LinearApiError';

  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly endpoint?: string,
    cause?: unknown
  ) {
    super(message, cause, statusCode === 429);
  }
}

export class VaultOperationError extends LinearSyncError {
  readonly _tag = 'VaultOperationError';

  constructor(
    message: string,
    public readonly operation: 'read' | 'write' | 'delete' | 'rename',
    public readonly filePath: string,
    cause?: unknown
  ) {
    super(message, cause, false);
  }
}

export class SyncConflictError extends LinearSyncError {
  readonly _tag = 'SyncConflictError';

  constructor(
    message: string,
    public readonly localVersion: unknown,
    public readonly remoteVersion: unknown
  ) {
    super(message, undefined, true);
  }
}
```

### Error Type Guards

```typescript
// Type guard functions
export function isLinearApiError(error: unknown): error is LinearApiError {
  return error instanceof LinearApiError;
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof LinearSyncError;
}

export function isErrorOfType<T extends AppError['_tag']>(
  error: unknown,
  tag: T
): error is Extract<AppError, { _tag: T }> {
  return isAppError(error) && error._tag === tag;
}

// Exhaustive error handling
export function handleError(error: AppError): string {
  switch (error._tag) {
    case 'LinearApiError':
      return `Linear API error: ${error.message}`;
    case 'VaultOperationError':
      return `Vault operation failed: ${error.operation} - ${error.filePath}`;
    case 'SyncConflictError':
      return `Sync conflict: ${error.message}`;
    case 'TemplateProcessingError':
      return `Template error: ${error.message}`;
    case 'ValidationError':
      return `Validation failed: ${error.message}`;
    case 'NetworkError':
      return `Network error: ${error.message}`;
    default:
      // TypeScript ensures this is never reached
      const _exhaustive: never = error;
      return _exhaustive;
  }
}
```

## 🔄 Type Augmentations

### Linear SDK Augmentation (`linear-sdk-augmentation.d.ts`)

```typescript
declare module '@linear/sdk' {
  interface Issue {
    // Add custom properties
    customField?: string;
  }

  interface WorkflowState {
    // Add helper methods
    isCompleted(): boolean;
    isActive(): boolean;
  }
}
```

### Obsidian API Extensions (`obsidian-extensions.d.ts`)

```typescript
declare module 'obsidian' {
  interface App {
    // Add plugin-specific methods
    linearSync?: {
      syncIssue(issueId: string): Promise<void>;
      getLinearNotes(): TFile[];
    };
  }

  interface MetadataCache {
    // Add custom metadata
    getLinearMetadata(file: TFile): LinearFrontmatter | null;
  }
}
```

## 🛡️ Type Safety Patterns

### Branded Types

```typescript
// Prevent mixing up string IDs
export type LinearId = string & { __brand: 'LinearId' };
export type TeamId = string & { __brand: 'TeamId' };
export type UserId = string & { __brand: 'UserId' };

// Constructor functions
export function linearId(id: string): LinearId {
  return id as LinearId;
}

export function teamId(id: string): TeamId {
  return id as TeamId;
}
```

### Template Literal Types

```typescript
// Enforce string formats
export type IssueIdentifier = `${Uppercase<string>}-${number}`;
export type ApiKey = `lin_api_${string}`;
export type WebhookUrl = `https://${string}/webhook`;

// Path templates
export type IssuePath = `${string}/[${IssueIdentifier}] ${string}.md`;
```

### Conditional Types

```typescript
// Type-level conditionals
export type IsArray<T> = T extends readonly unknown[] ? true : false;

export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object
    ? DeepReadonly<T[P]>
    : T[P];
};

export type RequiredKeys<T> = {
  [K in keyof T]-?: {} extends Pick<T, K> ? never : K;
}[keyof T];
```

## 🧪 Testing Types

### Type Testing

```typescript
import { expectType, expectError, expectAssignable } from 'tsd';

// Test type assignments
expectType<LinearId>(linearId('abc-123'));
expectError(linearId(123)); // Not a string

// Test discriminated unions
function testErrorHandling(error: AppError) {
  if (error._tag === 'LinearApiError') {
    expectType<number | undefined>(error.statusCode);
  }
}

// Test type guards
const error: unknown = new LinearApiError('test');
if (isLinearApiError(error)) {
  expectType<LinearApiError>(error);
}
```

## 📊 Type Utilities

### Utility Types

```typescript
// Pick optional properties
export type OptionalKeys<T> = {
  [K in keyof T]-?: {} extends Pick<T, K> ? K : never;
}[keyof T];

// Omit functions
export type OmitFunctions<T> = {
  [K in keyof T as T[K] extends Function ? never : K]: T[K];
};

// Deep partial
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object
    ? DeepPartial<T[P]>
    : T[P];
};

// Union to intersection
export type UnionToIntersection<U> =
  (U extends any ? (k: U) => void : never) extends
  ((k: infer I) => void) ? I : never;
```

## 🔮 Future Types

- [ ] Generated types from Linear GraphQL schema
- [ ] Runtime type validation with io-ts/zod
- [ ] Type-safe event system
- [ ] Plugin API type generation
- [ ] Schema validation types
- [ ] Type documentation generation

## 📚 Related Documentation

- [Configuration Types](../config/README.md)
- [Error Handling](../utils/error-handling.ts)
- [TypeScript Documentation](https://www.typescriptlang.org/)
- [Linear SDK Types](https://developers.linear.app/docs/sdk/getting-started)