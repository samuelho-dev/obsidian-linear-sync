# Obsidian Vault Adapter

Abstraction layer for Obsidian file system operations, providing a consistent interface for vault management, file operations, and metadata handling.

## 📄 Files

| File | Purpose |
|------|---------|
| `vault-adapter.ts` | Vault file operations and metadata management |

## 🎯 Purpose

Provides a clean abstraction over Obsidian's Vault API with:
- Unified file operations (CRUD)
- Folder management
- Metadata handling
- Path normalization
- Atomic write operations
- Template processing support

## ✨ Features

### File Operations
- **Create**: Create new notes with frontmatter
- **Read**: Read file contents as string
- **Update**: Modify existing files atomically
- **Delete**: Remove files and empty folders
- **Exists**: Check file/folder existence

### Metadata Management
- Frontmatter parsing and updating
- Cache access for metadata
- Link resolution
- Tag management

### Path Handling
- Cross-platform path normalization
- Relative/absolute path conversion
- Safe path construction
- Extension handling

## 🔧 Usage Examples

### Basic File Operations

```typescript
const vaultAdapter = new VaultAdapter(app);

// Create a new file
await vaultAdapter.createFile(
  "Daily Notes/2024-01-15.md",
  "# Daily Note\n\nContent here..."
);

// Read file contents
const content = await vaultAdapter.read("Notes/meeting.md");

// Update existing file
await vaultAdapter.write(
  "Notes/meeting.md",
  updatedContent
);

// Check if file exists
if (vaultAdapter.exists("Templates/issue.md")) {
  // File exists
}

// Delete a file
await vaultAdapter.delete("old-note.md");
```

### Folder Operations

```typescript
// Create nested folders
await vaultAdapter.createFolder("Projects/2024/Q1");

// List files in folder
const files = await vaultAdapter.getFilesInFolder("Projects");

// Get all markdown files
const markdownFiles = vaultAdapter.getAllMarkdownFiles();

// Check if folder exists
const folderExists = await vaultAdapter.folderExists("Archives");
```

### Metadata Operations

```typescript
// Get file metadata
const metadata = vaultAdapter.getMetadata("note.md");

// Update frontmatter
await vaultAdapter.updateFrontmatter("note.md", {
  tags: ["important", "review"],
  modified: new Date().toISOString()
});

// Process with metadata cache
const cache = app.metadataCache.getFileCache(file);
const frontmatter = cache?.frontmatter;
```

## 📊 Path Normalization

The adapter handles different path formats:

```typescript
// All these paths are normalized internally
vaultAdapter.read("Notes/file.md");
vaultAdapter.read("/Notes/file.md");
vaultAdapter.read("Notes\\file.md");  // Windows paths
vaultAdapter.read("./Notes/file.md");
```

## 🔄 Atomic Operations

File writes are atomic to prevent data loss:

```typescript
// Atomic write process:
// 1. Write to temporary file
// 2. Validate write succeeded
// 3. Rename to target file
// 4. Delete temporary file on error

await vaultAdapter.atomicWrite("important.md", content);
```

## 🚨 Error Handling

### Error Scenarios

| Scenario | Error Type | Handling |
|----------|------------|----------|
| File not found | `FileNotFoundError` | Return null or throw |
| Permission denied | `VaultOperationError` | Retry with user prompt |
| Path too long | `PathError` | Truncate and warn |
| Invalid characters | `PathError` | Sanitize path |
| Disk full | `VaultOperationError` | Alert user |

### Error Examples

```typescript
try {
  await vaultAdapter.read("nonexistent.md");
} catch (error) {
  if (error instanceof VaultOperationError) {
    console.error(`Vault operation failed: ${error.message}`);
    // Handle vault-specific error
  }
}
```

## 🔒 Safety Features

### Path Sanitization
```typescript
// Dangerous paths are sanitized
const safePath = vaultAdapter.sanitizePath("../../etc/passwd");
// Returns: "etc-passwd"
```

### Backup Before Modify
```typescript
// Create backup before dangerous operations
await vaultAdapter.backupFile("important.md");
await vaultAdapter.write("important.md", newContent);
```

## 📁 File Organization

### Recommended Structure
```
Vault Root/
├── Linear Issues/
│   ├── Team A/
│   │   ├── In Progress/
│   │   └── Done/
│   └── Team B/
├── Templates/
│   └── issue-template.md
└── .attachments/
    └── images/
```

## 🧪 Testing

### Mock Vault Operations
```typescript
class MockVaultAdapter extends VaultAdapter {
  private mockFiles = new Map<string, string>();

  async read(path: string): Promise<string> {
    return this.mockFiles.get(path) || "";
  }

  async write(path: string, content: string): Promise<void> {
    this.mockFiles.set(path, content);
  }
}
```

### Test File Operations
```typescript
describe('VaultAdapter', () => {
  it('should create nested folders', async () => {
    await adapter.createFolder('a/b/c');
    expect(await adapter.folderExists('a/b/c')).toBe(true);
  });

  it('should handle concurrent writes', async () => {
    await Promise.all([
      adapter.write('file.md', 'content1'),
      adapter.write('file.md', 'content2')
    ]);
    // Last write wins
  });
});
```

## 🔍 Performance Considerations

### Batch Operations
```typescript
// Instead of individual operations
for (const file of files) {
  await vaultAdapter.read(file);
}

// Use batch processing
const contents = await Promise.all(
  files.map(file => vaultAdapter.read(file))
);
```

### Cache Usage
```typescript
// Use metadata cache for better performance
const cache = this.app.metadataCache.getFileCache(file);
// Instead of parsing file content
```

## 📚 Related Documentation

- [Obsidian Vault API](https://docs.obsidian.md/Reference/TypeScript+API/Vault)
- [Parent: Adapters Layer](../README.md)
- [Vault Event Manager](../../infrastructure/obsidian/vault-event-manager.ts)
- [Error Types](../../types/errors.ts)