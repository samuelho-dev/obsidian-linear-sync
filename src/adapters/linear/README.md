# Linear API Adapter

Wrapper for the Linear SDK providing caching, retry mechanisms, and type-safe operations for Linear issue tracking integration.

## 📄 Files

| File | Purpose |
|------|---------|
| `linear-client.ts` | Main Linear API client with caching and retry logic |

## 🎯 Purpose

Provides a clean, reliable interface to the Linear API with:
- Automatic retry with exponential backoff
- Response caching to reduce API calls
- Type-safe operations using Linear SDK types
- Consistent error handling
- Rate limiting compliance

## ✨ Features

### Response Caching
- **TTL**: 5-minute cache for API responses
- **Invalidation**: Automatic on mutation operations
- **Storage**: In-memory cache with size limits

### Retry Logic
- **Max Retries**: 3 attempts
- **Backoff**: Exponential (1s, 2s, 4s)
- **Retry Conditions**: Network errors, 5xx status codes
- **Circuit Breaker**: Prevents cascading failures

### Type Safety
- Uses official `@linear/sdk` types
- Compile-time type checking
- IntelliSense support for all operations

## 🔧 Usage Examples

### Basic Operations

```typescript
// Initialize the client
const linearClient = new LinearClient(apiKey);

// Fetch all issues for a team
const issues = await linearClient.fetchTeamIssues(teamId);

// Fetch a single issue
const issue = await linearClient.fetchIssue(issueId);

// Update issue state
await linearClient.updateIssueState(issueId, stateId);

// Fetch workflow states
const states = await linearClient.fetchWorkflowStates();
```

### With Error Handling

```typescript
try {
  const issue = await linearClient.fetchIssue(issueId);
  // Process issue
} catch (error) {
  if (error instanceof LinearApiError) {
    console.error(`Linear API error: ${error.message}`);
    // Handle API-specific error
  } else {
    // Handle unexpected error
  }
}
```

## 📊 Cached Operations

The following operations utilize caching:

| Operation | Cache Key | TTL |
|-----------|-----------|-----|
| `fetchTeamIssues()` | `team-issues-{teamId}` | 5 min |
| `fetchIssue()` | `issue-{issueId}` | 5 min |
| `fetchWorkflowStates()` | `workflow-states` | 5 min |
| `fetchTeams()` | `teams` | 5 min |

## 🔄 Retry Configuration

```typescript
interface RetryConfig {
  maxRetries: 3;
  initialDelay: 1000;      // 1 second
  maxDelay: 32000;         // 32 seconds
  backoffMultiplier: 2;    // Double each retry
}
```

## 🚨 Error Handling

### Error Types

```typescript
// API errors are wrapped in domain-specific types
class LinearApiError extends Error {
  constructor(
    message: string,
    public originalError?: unknown,
    public statusCode?: number
  ) {
    super(message);
  }
}
```

### Common Error Scenarios

| Scenario | Handling |
|----------|----------|
| Network timeout | Retry with backoff |
| 401 Unauthorized | Throw immediately, no retry |
| 429 Rate limited | Retry with increased delay |
| 500 Server error | Retry with backoff |
| Invalid API key | Throw LinearApiError |

## 🔌 Linear SDK Integration

The adapter wraps the official `@linear/sdk` package:

```typescript
import { LinearClient as SDK } from "@linear/sdk";

export class LinearClient {
  private sdk: SDK;

  constructor(apiKey: string) {
    this.sdk = new SDK({ apiKey });
  }
}
```

## 📈 Performance Optimization

### Batching
Group multiple operations when possible:

```typescript
// Instead of multiple calls
const issue1 = await client.fetchIssue(id1);
const issue2 = await client.fetchIssue(id2);

// Use batch operations
const issues = await client.fetchIssues([id1, id2]);
```

### Cache Warming
Pre-fetch commonly used data:

```typescript
// Warm cache on startup
await client.fetchWorkflowStates();
await client.fetchTeams();
```

## 🧪 Testing

### Unit Testing
```typescript
// Mock the Linear SDK
jest.mock('@linear/sdk');

// Test with mocked responses
const mockSdk = new MockLinearClient();
const client = new LinearClient('test-key');
```

### Integration Testing
```typescript
// Use test API key
const client = new LinearClient(process.env.LINEAR_TEST_API_KEY);

// Test against Linear's staging environment
const issue = await client.fetchIssue('test-issue-id');
```

## 🔍 Debugging

Enable debug logging:

```typescript
// Set debug flag for verbose logging
const client = new LinearClient(apiKey, { debug: true });

// Logs will include:
// - API calls made
// - Cache hits/misses
// - Retry attempts
// - Error details
```

## 📚 Related Documentation

- [Linear SDK Documentation](https://developers.linear.app/docs/sdk/getting-started)
- [Linear API Reference](https://developers.linear.app/docs/graphql/working-with-the-graphql-api)
- [Parent: Adapters Layer](../README.md)
- [Error Types](../../types/errors.ts)