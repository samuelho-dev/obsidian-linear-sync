# Utility Functions

Shared utility functions, helpers, and integrations used across the Linear Sync plugin.

## 📄 Files

| File                       | Purpose                                           |
| -------------------------- | ------------------------------------------------- |
| `linear-formatters.ts`     | Format Linear data for display                    |
| `error-handling.ts`        | Error message formatting and user-friendly errors |
| `templater-integration.ts` | Integration with Templater plugin                 |

## 🎯 Purpose

The utils module provides:

- Data formatting and transformation
- Error message handling
- Plugin integrations
- Common helper functions
- String manipulation utilities
- Date/time formatting

## 📊 Linear Formatters

### Purpose

Format Linear data for human-readable display in Obsidian notes.

### Priority Formatting

```typescript
export function formatPriority(priority: number): string {
  const priorities = {
    0: "🔴 Urgent",
    1: "🟠 High",
    2: "🟡 Medium",
    3: "🟢 Low",
    4: "⚪ None",
  };

  return priorities[priority] || "⚪ None";
}

// Usage
const formatted = formatPriority(1); // "🟠 High"
```

### State Formatting

```typescript
export function formatState(state: WorkflowState): string {
  const icons = {
    backlog: "📋",
    unstarted: "⏸️",
    started: "▶️",
    completed: "✅",
    canceled: "❌",
  };

  const icon = icons[state.type] || "❓";
  return `${icon} ${state.name}`;
}
```

### Date Formatting

```typescript
export function formatLinearDate(date: string | Date | null): string {
  if (!date) return "No date";

  const d = typeof date === "string" ? new Date(date) : date;

  // Format as "Jan 15, 2024"
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatRelativeDate(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;

  return formatLinearDate(date);
}
```

### Estimate Formatting

```typescript
export function formatEstimate(estimate: number | null): string {
  if (!estimate) return "No estimate";

  if (estimate < 1) {
    return "⚡ XS";
  } else if (estimate <= 2) {
    return "🔹 S";
  } else if (estimate <= 5) {
    return "🔷 M";
  } else if (estimate <= 8) {
    return "🔶 L";
  } else {
    return "🔺 XL";
  }
}
```

### User Formatting

```typescript
export function formatUser(user: User | null): string {
  if (!user) return "Unassigned";

  if (user.displayName) {
    return user.displayName;
  }

  if (user.name) {
    return user.name;
  }

  return user.email?.split("@")[0] || "Unknown";
}

export function formatUserMention(user: User): string {
  return `@${user.displayName || user.name}`;
}
```

### URL Formatting

```typescript
export function formatLinearUrl(issue: Issue): string {
  return `https://linear.app/issue/${issue.identifier}`;
}

export function createLinearDeepLink(issueId: string): string {
  return `linear://issue/${issueId}`;
}
```

## 🚨 Error Handling

### User-Friendly Messages

```typescript
export function getUserFriendlyMessage(error: unknown): string {
  // Handle known error types
  if (error instanceof LinearApiError) {
    return getLinearApiMessage(error);
  }

  if (error instanceof VaultOperationError) {
    return getVaultOperationMessage(error);
  }

  // Network errors
  if (isNetworkError(error)) {
    return "Network connection failed. Please check your internet connection.";
  }

  // Generic errors
  if (error instanceof Error) {
    return sanitizeErrorMessage(error.message);
  }

  return "An unexpected error occurred. Please try again.";
}
```

### Error Message Mapping

```typescript
function getLinearApiMessage(error: LinearApiError): string {
  const statusMessages: Record<number, string> = {
    401: "Invalid API key. Please check your Linear settings.",
    403: "Access denied. Please check your permissions.",
    404: "Issue not found. It may have been deleted.",
    429: "Rate limit exceeded. Please wait a moment.",
    500: "Linear server error. Please try again later.",
  };

  if (error.statusCode) {
    return (
      statusMessages[error.statusCode] ||
      `Linear API error (${error.statusCode})`
    );
  }

  return "Failed to connect to Linear. Please check your API key.";
}
```

### Error Context

```typescript
export function formatErrorContext(
  error: Error,
  context: Record<string, unknown>,
): string {
  const lines = [`Error: ${error.message}`, "", "Context:"];

  for (const [key, value] of Object.entries(context)) {
    lines.push(`  ${key}: ${JSON.stringify(value)}`);
  }

  if (error.stack) {
    lines.push("", "Stack trace:", error.stack);
  }

  return lines.join("\n");
}
```

## 🔌 Templater Integration

### Purpose

Integrate with the Templater plugin to provide Linear data in templates.

### Integration Check

```typescript
export class TemplaterIntegration {
  private templaterApi?: any;

  constructor(private app: App) {
    this.checkTemplaterPlugin();
  }

  private checkTemplaterPlugin(): boolean {
    const templater = this.app.plugins?.plugins?.["templater-obsidian"];

    if (templater?.enabled) {
      this.templaterApi = templater.templater;
      return true;
    }

    return false;
  }

  isAvailable(): boolean {
    return !!this.templaterApi;
  }
}
```

### Template Variables

```typescript
export function registerTemplateVariables(templater: any, issue: Issue): void {
  if (!templater) return;

  // Register Linear issue data
  templater.current_functions_object.linear = {
    id: issue.id,
    identifier: issue.identifier,
    title: issue.title,
    description: issue.description,
    state: issue.state?.name,
    priority: formatPriority(issue.priority),
    assignee: formatUser(issue.assignee),
    url: formatLinearUrl(issue),

    // Helper functions
    formatDate: (date: string) => formatLinearDate(date),
    formatEstimate: (est: number) => formatEstimate(est),
  };
}
```

### Template Processing

```typescript
export async function processTemplate(
  app: App,
  templatePath: string,
  data: Record<string, any>,
): Promise<string> {
  const integration = new TemplaterIntegration(app);

  if (!integration.isAvailable()) {
    // Fallback to simple replacement
    return processSimpleTemplate(templatePath, data);
  }

  // Use Templater
  const templater = integration.getTemplater();
  return await templater.parse_template(templatePath, data);
}

function processSimpleTemplate(
  template: string,
  data: Record<string, any>,
): string {
  let result = template;

  // Replace {{variable}} patterns
  for (const [key, value] of Object.entries(data)) {
    const pattern = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    result = result.replace(pattern, String(value));
  }

  return result;
}
```

## 🛠️ Common Helpers

### String Utilities

```typescript
export function sanitizeFilename(filename: string): string {
  // Remove invalid characters
  const invalid = /[<>:"/\\|?*]/g;
  let sanitized = filename.replace(invalid, "-");

  // Limit length
  if (sanitized.length > 255) {
    sanitized = sanitized.substring(0, 252) + "...";
  }

  return sanitized.trim();
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;

  return text.substring(0, maxLength - 3) + "...";
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}
```

### Array Utilities

```typescript
export function groupBy<T, K extends keyof T>(
  array: T[],
  key: K,
): Record<string, T[]> {
  return array.reduce(
    (groups, item) => {
      const group = String(item[key]);
      groups[group] = groups[group] || [];
      groups[group].push(item);
      return groups;
    },
    {} as Record<string, T[]>,
  );
}

export function uniqueBy<T>(array: T[], key: keyof T): T[] {
  const seen = new Set();
  return array.filter((item) => {
    const value = item[key];
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}
```

### Object Utilities

```typescript
export function deepMerge<T extends object>(target: T, source: Partial<T>): T {
  const result = { ...target };

  for (const key in source) {
    const value = source[key];

    if (value && typeof value === "object" && !Array.isArray(value)) {
      result[key] = deepMerge(result[key], value);
    } else {
      result[key] = value;
    }
  }

  return result;
}

export function pick<T, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> {
  const result = {} as Pick<T, K>;

  for (const key of keys) {
    if (key in obj) {
      result[key] = obj[key];
    }
  }

  return result;
}
```

## 🧪 Testing Utilities

### Test Helpers

```typescript
describe("Formatters", () => {
  it("should format priority correctly", () => {
    expect(formatPriority(0)).toBe("🔴 Urgent");
    expect(formatPriority(4)).toBe("⚪ None");
    expect(formatPriority(99)).toBe("⚪ None");
  });

  it("should format dates correctly", () => {
    const date = new Date("2024-01-15");
    expect(formatLinearDate(date)).toBe("Jan 15, 2024");
    expect(formatLinearDate(null)).toBe("No date");
  });

  it("should sanitize filenames", () => {
    expect(sanitizeFilename("file<>name.md")).toBe("file--name.md");
    expect(sanitizeFilename("a".repeat(300))).toHaveLength(255);
  });
});
```

## 📈 Performance Utilities

### Memoization

```typescript
export function memoize<T extends (...args: any[]) => any>(fn: T): T {
  const cache = new Map();

  return ((...args: Parameters<T>) => {
    const key = JSON.stringify(args);

    if (cache.has(key)) {
      return cache.get(key);
    }

    const result = fn(...args);
    cache.set(key, result);
    return result;
  }) as T;
}
```

### Debounce (Simple)

```typescript
export function debounce<T extends (...args: any[]) => void>(
  fn: T,
  delay: number,
): T {
  let timeout: NodeJS.Timeout;

  return ((...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  }) as T;
}
```

## 🔮 Future Utilities

- [ ] Markdown utilities
- [ ] Graph/link utilities
- [ ] Search utilities
- [ ] Diff/merge utilities
- [ ] Encryption utilities
- [ ] Compression utilities
- [ ] Validation utilities
- [ ] Localization utilities

## 📚 Related Documentation

- [Error Types](../types/errors.ts)
- [Configuration](../config/README.md)
- [Templater Plugin](https://github.com/SilentVoid13/Templater)
- [Architecture Overview](../README.md)
