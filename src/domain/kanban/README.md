# Kanban Domain

Domain logic for parsing kanban boards, detecting card movements, and mapping changes to Linear workflow states.

## 📄 Files

| File | Purpose |
|------|---------|
| `kanban-parser.ts` | Parse markdown kanban boards into structured data |
| `kanban-change-detector.ts` | Detect card movements between columns |
| `index.ts` | Public API exports |

## 🎯 Purpose

The kanban domain provides:
- Parsing of markdown-based kanban boards
- Detection of card movements between columns
- Mapping of columns to Linear workflow states
- Change tracking and comparison
- Board structure validation

## 📋 Kanban Board Format

### Expected Structure

```markdown
# Team Kanban Board

## Backlog
- [ ] [ENG-123](linear-app://...) Task title
- [ ] [ENG-124](linear-app://...) Another task

## In Progress
- [ ] [ENG-125](linear-app://...) Working on this

## Done
- [x] [ENG-126](linear-app://...) Completed task
```

### Board Elements

| Element | Format | Purpose |
|---------|--------|---------|
| Column Header | `## Column Name` | Defines workflow state |
| Card | `- [ ] [ID](link) Title` | Represents an issue |
| Checkbox | `[ ]` or `[x]` | Shows completion status |
| Issue ID | `[ENG-123]` | Issue identifier |
| Link | `(linear-app://...)` | Deep link to Linear |

## 🔄 Core Operations

### Kanban Parser

Transforms markdown content into structured board data:

```typescript
interface ParsedKanbanBoard {
  columns: Map<string, string[]>;      // Column name -> Issue IDs
  issueToColumn: Map<string, string>;  // Issue ID -> Column name
  issueDetails: Map<string, IssueCard>; // Issue ID -> Card details
}

interface IssueCard {
  id: string;
  identifier: string;
  title: string;
  checked: boolean;
  link?: string;
}
```

#### Parsing Example

```typescript
const parser = new KanbanParser();
const board = parser.parse(markdownContent);

// Access parsed data
const backlogIssues = board.columns.get("Backlog");
const issueColumn = board.issueToColumn.get("ENG-123");
const cardDetails = board.issueDetails.get("ENG-123");
```

### Kanban Change Detector

Identifies card movements between board states:

```typescript
interface KanbanChange {
  identifier: string;      // Issue identifier (e.g., "ENG-123")
  oldColumn?: string;      // Previous column name
  newColumn: string;       // Current column name
  newStateId: string | null; // Mapped Linear state ID
  teamId: string;
  teamConfig: TeamConfig;
}
```

#### Change Detection Flow

```mermaid
flowchart LR
    A[Old Board State] --> C[Compare]
    B[New Board State] --> C
    C --> D{Changes?}
    D -->|Yes| E[Generate Changes]
    D -->|No| F[No Action]
    E --> G[Map to States]
    G --> H[Apply to Linear]
```

#### Detection Example

```typescript
const detector = new KanbanChangeDetector();

// Compare board states
const oldBoard = parser.parse(oldContent);
const newBoard = parser.parse(newContent);
const changes = detector.detectBoardChanges(oldBoard, newBoard);

// Process changes
for (const change of changes) {
  console.log(`${change.identifier}: ${change.oldColumn} -> ${change.newColumn}`);
}
```

## 🗺️ State Mapping

### Column to State Configuration

Columns are mapped to Linear workflow states via team configuration:

```typescript
interface StateConfig {
  stateId: string;        // Linear state ID
  stateName: string;      // Linear state name
  kanbanColumn: string;   // Kanban column name
}

// Example mapping
const stateConfig: StateConfig[] = [
  { stateId: "abc123", stateName: "Backlog", kanbanColumn: "Backlog" },
  { stateId: "def456", stateName: "In Progress", kanbanColumn: "In Progress" },
  { stateId: "ghi789", stateName: "Done", kanbanColumn: "Done" }
];
```

### Mapping Process

```typescript
const detector = new KanbanChangeDetector();

// Map column to state ID
const stateId = detector.mapColumnToStateId("In Progress", teamConfig);

// Build enriched changes
const changes = detector.buildKanbanChanges(
  comparisons,
  teamId,
  teamConfig,
  kanbanPath
);
```

## 🚨 Error Handling

### Common Scenarios

| Scenario | Handling |
|----------|----------|
| Invalid markdown structure | Log warning, skip card |
| Missing state mapping | Skip sync for that card |
| Duplicate cards | Use first occurrence |
| Malformed issue ID | Attempt to extract, warn if failed |
| Empty columns | Allowed, no action needed |

### Validation

```typescript
// Validate board structure
if (!content.includes("##")) {
  throw new Error("No columns found in kanban board");
}

// Validate state mapping
if (!teamConfig.stateConfigs.find(s => s.kanbanColumn === columnName)) {
  console.warn(`No state mapping for column: ${columnName}`);
  return null;
}
```

## 📊 Cache Management

The detector maintains a content cache for comparison:

```typescript
class KanbanChangeDetector {
  private contentCache = new Map<string, string>();

  getCachedContent(filePath: string): string | undefined {
    return this.contentCache.get(filePath);
  }

  updateCache(filePath: string, content: string) {
    this.contentCache.set(filePath, content);
  }
}
```

## 🧪 Testing

### Parser Testing

```typescript
describe('KanbanParser', () => {
  it('should parse board structure', () => {
    const content = `## Backlog\n- [ ] [ENG-123] Test`;
    const board = parser.parse(content);

    expect(board.columns.get("Backlog")).toContain("ENG-123");
    expect(board.issueToColumn.get("ENG-123")).toBe("Backlog");
  });

  it('should handle multiple columns', () => {
    const board = parser.parse(multiColumnContent);
    expect(board.columns.size).toBe(3);
  });
});
```

### Change Detection Testing

```typescript
describe('KanbanChangeDetector', () => {
  it('should detect card movement', () => {
    const oldBoard = createBoard({ "ENG-123": "Backlog" });
    const newBoard = createBoard({ "ENG-123": "In Progress" });

    const changes = detector.detectBoardChanges(oldBoard, newBoard);

    expect(changes).toHaveLength(1);
    expect(changes[0].oldColumn).toBe("Backlog");
    expect(changes[0].newColumn).toBe("In Progress");
  });
});
```

## 📈 Performance Optimization

### Parsing Optimization
- Use regex compilation outside loops
- Stream large boards instead of loading entire content
- Cache parsed results when possible

### Change Detection Optimization
- Use Map for O(1) lookups
- Only compare changed sections
- Batch multiple changes for processing

## 🔮 Future Enhancements

- [ ] Support for subtasks in cards
- [ ] Labels and tags parsing
- [ ] Card reordering within columns
- [ ] Multi-board support
- [ ] Custom card formats
- [ ] Board templates

## 📚 Related Documentation

- [Parent: Domain Layer](../README.md)
- [Sync Orchestrator](../sync/README.md)
- [Vault Event Manager](../../infrastructure/obsidian/vault-event-manager.ts)
- [Team Configuration](../../config/settings.ts)