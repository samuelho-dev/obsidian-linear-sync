# Linear to Vault Sync Domain

Domain logic for transforming Linear issues into Obsidian notes, including metadata building, template processing, and file generation.

## 📄 Files

| File                               | Purpose                                       |
| ---------------------------------- | --------------------------------------------- |
| `issue-metadata-builder.ts`        | Build frontmatter metadata from Linear issues |
| `issue-file-generator.ts`          | Generate and update note files                |
| `template-data-builder.ts`         | Prepare data for template rendering           |
| `progressive-template-resolver.ts` | Resolve and apply templates progressively     |
| `index.ts`                         | Public API exports                            |

## 🎯 Purpose

This domain handles the transformation pipeline from Linear issues to Obsidian notes:

- Extract and format issue metadata
- Build template data structures
- Resolve and apply templates
- Generate markdown files with frontmatter
- Handle file organization and naming

## 🔄 Transformation Pipeline

```mermaid
graph LR
    subgraph "Linear Data"
        I[Issue]
    end

    subgraph "Transformation"
        MB[Metadata Builder]
        TB[Template Builder]
        TR[Template Resolver]
    end

    subgraph "Output"
        FG[File Generator]
        N[Note File]
    end

    I --> MB
    I --> TB
    MB --> FG
    TB --> TR
    TR --> FG
    FG --> N
```

## 📋 Core Components

### Issue Metadata Builder

Extracts and formats issue metadata for frontmatter:

```typescript
interface IssueMetadata {
  // Core fields (always included)
  linear_id: string;
  linear_identifier: string;
  linear_url: string;
  linear_state: string;
  title: string;

  // Optional sync fields
  priority?: number;
  estimate?: number;
  due_date?: string;
  assignee_id?: string;
  assignee_name?: string;
  labels?: string[];

  // Metadata
  created_at: string;
  updated_at: string;
  last_sync: string;
}
```

#### Building Metadata

```typescript
const builder = new IssueMetadataBuilder();
const metadata = await builder.buildMetadata(
  issue,
  syncFields,
  teamId,
  teamName,
);

// Result in frontmatter format:
// ---
// linear_id: "abc-123"
// linear_identifier: "ENG-456"
// linear_state: "In Progress"
// title: "Implement feature X"
// priority: 1
// assignee_name: "John Doe"
// ---
```

### Template Data Builder

Prepares comprehensive data for template rendering:

```typescript
interface TemplateData {
  // Issue fields
  identifier: string;
  title: string;
  description: string;
  state: string;
  priority: string;

  // Related entities
  assignee: UserData;
  team: TeamData;
  project?: ProjectData;
  cycle?: CycleData;

  // Collections
  labels: Label[];
  comments: Comment[];
  attachments: Attachment[];

  // Metadata
  urls: {
    issue: string;
    team: string;
    project?: string;
  };
  dates: {
    created: string;
    updated: string;
    due?: string;
  };
}
```

#### Data Enrichment

```typescript
const builder = new TemplateDataBuilder();
const templateData = await builder.build(issue, {
  includeComments: true,
  includeAttachments: true,
  includeRelations: true,
});
```

### Progressive Template Resolver

Resolves templates with fallback support:

```typescript
class ProgressiveTemplateResolver {
  async resolveTemplate(
    teamConfig: TeamConfig,
    issueType?: string,
  ): Promise<string> {
    // Priority order:
    // 1. Issue type specific template (e.g., bug-template.md)
    // 2. Team-specific template (e.g., team-template.md)
    // 3. Global default template
    // 4. Built-in fallback
  }
}
```

#### Template Resolution Flow

```mermaid
flowchart TD
    A[Start] --> B{Issue Type Template?}
    B -->|Yes| C[Use Issue Template]
    B -->|No| D{Team Template?}
    D -->|Yes| E[Use Team Template]
    D -->|No| F{Global Template?}
    F -->|Yes| G[Use Global Template]
    F -->|No| H[Use Built-in Template]
```

### Issue File Generator

Generates and manages note files:

```typescript
class IssueFileGenerator {
  async generateFilesForIssue(
    issue: Issue,
    teamConfig: TeamConfig,
    directoryPath: string,
    syncFields: SyncFieldConfig,
  ): Promise<void> {
    // 1. Build metadata
    // 2. Resolve template
    // 3. Render content
    // 4. Generate file path
    // 5. Write to vault
  }

  async updateFilesMetadata(
    files: TFile[],
    updates: MetadataUpdates,
  ): Promise<void> {
    // Batch update frontmatter
  }
}
```

## 📝 Template System

### Template Variables

Templates can use the following variables:

| Variable            | Description       | Example                 |
| ------------------- | ----------------- | ----------------------- |
| `{{identifier}}`    | Issue key         | ENG-123                 |
| `{{title}}`         | Issue title       | Fix login bug           |
| `{{description}}`   | Issue description | Detailed description... |
| `{{state}}`         | Current state     | In Progress             |
| `{{priority}}`      | Priority level    | High                    |
| `{{assignee.name}}` | Assignee name     | Jane Smith              |
| `{{team.name}}`     | Team name         | Engineering             |
| `{{labels}}`        | Label list        | bug, urgent             |
| `{{url}}`           | Linear URL        | https://linear.app/...  |

### Example Template

```markdown
---
linear_id: { { linear_id } }
linear_identifier: { { identifier } }
title: { { title } }
state: { { state } }
---

# {{identifier}}: {{title}}

**Status:** {{state}}
**Assignee:** {{assignee.name}}
**Priority:** {{priority}}

## Description

{{description}}

## Comments

{{#comments}}

- **{{author}}** ({{date}}): {{body}}
  {{/comments}}

---

_Last synced: {{last_sync}}_
```

## 🗂️ File Organization

### Naming Convention

```typescript
function generateFileName(issue: Issue): string {
  // Format: [TEAM-123] Title.md
  const sanitizedTitle = sanitizeForFilename(issue.title);
  return `[${issue.identifier}] ${sanitizedTitle}.md`;
}
```

### Directory Structure

```
Team Folder/
├── Backlog/
│   └── [ENG-123] Feature request.md
├── In Progress/
│   └── [ENG-124] Bug fix.md
└── Done/
    └── [ENG-125] Completed task.md
```

## 🚨 Error Handling

### Common Scenarios

| Scenario                | Handling               |
| ----------------------- | ---------------------- |
| Template not found      | Fall back to default   |
| Invalid template syntax | Use built-in template  |
| File name too long      | Truncate with ellipsis |
| Duplicate file names    | Append unique suffix   |
| Missing required fields | Use placeholder values |

## 🧪 Testing

### Metadata Builder Testing

```typescript
describe("IssueMetadataBuilder", () => {
  it("should include sync fields when enabled", async () => {
    const metadata = await builder.buildMetadata(
      mockIssue,
      { priority: true, estimate: false },
      "team-1",
      "Engineering",
    );

    expect(metadata.priority).toBe(1);
    expect(metadata.estimate).toBeUndefined();
  });
});
```

### Template Resolver Testing

```typescript
describe("ProgressiveTemplateResolver", () => {
  it("should fall back to default template", async () => {
    const template = await resolver.resolveTemplate(
      teamConfigWithoutTemplate,
      "bug",
    );

    expect(template).toContain("{{identifier}}");
    expect(template).toContain("{{title}}");
  });
});
```

## 📈 Performance Optimization

### Caching Strategies

- Cache resolved templates per team
- Cache generated file paths
- Batch metadata updates

### Async Operations

- Parallel file generation for multiple issues
- Stream large template renders
- Lazy load related data

## 🔮 Future Enhancements

- [ ] Custom field mapping
- [ ] Template inheritance
- [ ] Conditional template sections
- [ ] Rich media embedding
- [ ] Cross-linking between related issues
- [ ] Template validation UI

## 📚 Related Documentation

- [Parent: Domain Layer](../README.md)
- [Sync Orchestrator](../sync/sync-orchestrator.ts)
- [Vault Adapter](../../adapters/obsidian/README.md)
- [Template Configuration](../../config/settings.ts)

