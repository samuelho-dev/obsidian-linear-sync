# Templater Integration Guide

> **Complete guide to configuring and using Templater with the Linear Sync Plugin**

## 📋 Overview

The Linear Sync Plugin uses [Templater](https://github.com/SilentVoid13/Templater) to dynamically generate documentation files based on Linear issue data. This guide covers template configuration, variable usage, and customization.

## 🚀 Prerequisites

### 1. Install Templater Plugin

1. Open Obsidian Settings
2. Navigate to Community Plugins
3. Search for "Templater"
4. Install and enable the plugin

### 2. Configure Templater Settings

```yaml
# Recommended Templater Settings
Template folder location: templates/kanban-template
Trigger Templater on new file creation: true
Enable System Commands: false (for security)
Enable Folder Templates: true
```

## 📁 Template File Structure

The plugin expects templates in `docs/templates/kanban-template/`:

```
templates/kanban-template/
├── 01-prd.md          # Product Requirements Document
├── 02-architecture.md # Technical Architecture
├── 03-task.md         # Implementation Tasks
├── 04-audit.md        # Review Checklist
└── 05-changelog.md    # Release Notes
```

## 🎯 Template Variables

### Linear Issue Variables

All Linear data is available through the `linear` object:

```javascript
// ========================================
// CORE INFORMATION
// ========================================
<% linear.id %>           // Unique issue ID (UUID)
<% linear.identifier %>   // Issue key (e.g., ENG-123)
<% linear.title %>        // Issue title
<% linear.description %>  // Full description (Markdown)
<% linear.url %>          // Direct link to Linear issue

// ========================================
// STATE & WORKFLOW
// ========================================
<% linear.state %>        // Current state name (e.g., "In Progress")
<% linear.state_type %>   // State type (started/unstarted/completed/canceled)
<% linear.state_color %>  // State color (hex code, e.g., "#f2c94c")
<% linear.phase %>        // Current phase directory (e.g., "01-planning")

// ========================================
// PRIORITY & ESTIMATION
// ========================================
<% linear.priority %>     // Priority number (0-4, 0=None, 1=Urgent, 4=Low)
<% linear.priority_name %> // Priority label (Urgent/High/Medium/Low/No Priority)
<% linear.estimate %>     // Story points estimate (number)

// ========================================
// TEAM & WORKSPACE
// ========================================
<% linear.team_id %>      // Team UUID
<% linear.team_name %>    // Team name (e.g., "Engineering")
<% linear.team_key %>     // Team key (e.g., "ENG")
<% linear.workspace_name %> // Organization/workspace name
<% linear.workspace_id %>  // Organization UUID

// ========================================
// ASSIGNEE
// ========================================
<% linear.assignee %>     // Assigned user name (or "Unassigned")
<% linear.assignee_email %> // Assignee email address

// ========================================
// CREATOR
// ========================================
<% linear.creator_name %>  // Issue creator name
<% linear.creator_email %> // Creator email address

// ========================================
// DATES (all in YYYY-MM-DD format)
// ========================================
<% linear.created_at %>   // Issue creation date
<% linear.updated_at %>   // Last updated date
<% linear.due_date %>     // Due date (if set)
<% linear.started_at %>   // When work started (if in progress)
<% linear.completed_at %> // When issue was completed
<% linear.canceled_at %>  // When issue was canceled
<% linear.archived_at %>  // When issue was archived

// ========================================
// PROJECT
// ========================================
<% linear.project %>      // Project name
<% linear.project_url %>  // Direct link to project

// ========================================
// CYCLE (SPRINT)
// ========================================
<% linear.cycle_number %>    // Sprint/cycle number (0 if not in cycle)
<% linear.cycle_starts_at %> // Cycle start date (YYYY-MM-DD)
<% linear.cycle_ends_at %>   // Cycle end date (YYYY-MM-DD)

// ========================================
// LABELS
// ========================================
<% linear.labels %>       // Comma-separated label names

// ========================================
// PARENT & SUBTASKS
// ========================================
<% linear.parent_identifier %> // Parent issue identifier (for subtasks)
<% linear.parent_url %>        // Link to parent issue
<% linear.subtask_count %>     // Number of child issues

// ========================================
// RELATIONS
// ========================================
<% linear.blocks %>       // Comma-separated identifiers of blocked issues
<% linear.blocked_by %>   // Comma-separated identifiers of blocking issues

// ========================================
// ENGAGEMENT METRICS
// ========================================
<% linear.comment_count %>         // Number of comments
<% linear.attachment_count %>      // Number of attachments
<% linear.customer_ticket_count %> // Number of linked customer tickets

// ========================================
// DEVELOPER WORKFLOW
// ========================================
<% linear.branch_name %>  // Git branch name (if set)

// ========================================
// PLUGIN METADATA
// ========================================
<% linear.directory %>    // Target directory path for this issue
```

### Templater Date Functions

```javascript
// Current date/time
<% tp.date.now("YYYY-MM-DD") %>           // Today's date
<% tp.date.now("YYYY-MM-DD HH:mm") %>     // Current timestamp
<% tp.date.now("MMM DD, YYYY") %>         // Formatted date

// Relative dates
<% tp.date.now("YYYY-MM-DD", 7) %>        // 7 days from now
<% tp.date.now("YYYY-MM-DD", -7) %>       // 7 days ago
<% tp.date.weekday("YYYY-MM-DD", 0) %>    // Next Monday
```

### Custom Helper Variables

```javascript
// File metadata
<% phase %>               // Current phase identifier
<% template_type %>       // Template name (prd, architecture, etc.)
<% template_version %>    // Template version number

// Conditional content
<% linear.has_description ? linear.description : "No description provided" %>
<% linear.priority > 2 ? "⚠️ High Priority" : "" %>
```

## 📝 Template Examples

### Example 1: PRD Template Header (with all metadata)

```markdown
---
linear_id: <% linear.id %>
linear_identifier: <% linear.identifier %>
linear_state: <% linear.state %>
linear_state_type: <% linear.state_type %>
linear_team_id: <% linear.team_id %>
linear_team_name: <% linear.team_name %>
auto_sync: true
template_type: prd
phase: <% linear.phase %>
created: <% tp.date.now("YYYY-MM-DD HH:mm") %>
priority: <% linear.priority %>
estimate: <% linear.estimate %>
due_date: <% linear.due_date %>
assignee: <% linear.assignee %>
assignee_email: <% linear.assignee_email %>
creator_name: <% linear.creator_name %>
creator_email: <% linear.creator_email %>
project: <% linear.project %>
cycle_number: <% linear.cycle_number %>
labels: <% linear.labels %>
parent_identifier: <% linear.parent_identifier %>
subtask_count: <% linear.subtask_count %>
---

# PRD: <% linear.identifier %> - <% linear.title %>

**Status**: <% linear.state %> (<% linear.state_type %>) | **Priority**: <% linear.priority_name %>
**Assignee**: <% linear.assignee %> (<% linear.assignee_email %>)
**Creator**: <% linear.creator_name %> (<% linear.creator_email %>)
**Team**: <% linear.team_name %> (<% linear.team_key %>)
**Workspace**: <% linear.workspace_name %>

## Timeline
- **Created**: <% linear.created_at %>
- **Updated**: <% linear.updated_at %>
- **Due Date**: <% linear.due_date || "Not set" %>
<% if (linear.started_at) { %>- **Started**: <% linear.started_at %><% } %>
<% if (linear.completed_at) { %>- **Completed**: <% linear.completed_at %><% } %>

## Project Context
<% if (linear.project) { %>**Project**: [<% linear.project %>](<% linear.project_url %>)<% } %>
<% if (linear.cycle_number > 0) { %>**Sprint**: Cycle <% linear.cycle_number %> (<% linear.cycle_starts_at %> to <% linear.cycle_ends_at %>)<% } %>
<% if (linear.parent_identifier) { %>**Parent Issue**: <% linear.parent_identifier %> - [View](<% linear.parent_url %>)<% } %>
<% if (linear.subtask_count > 0) { %>**Subtasks**: <% linear.subtask_count %> child issues<% } %>

## Labels
<% linear.labels || "None" %>

## Relations
<% if (linear.blocks) { %>**Blocks**: <% linear.blocks %><% } %>
<% if (linear.blocked_by) { %>**Blocked By**: <% linear.blocked_by %><% } %>

## Development
<% if (linear.branch_name) { %>**Branch**: `<% linear.branch_name %>`<% } %>
**Estimate**: <% linear.estimate %> points
**Comments**: <% linear.comment_count %>
**Attachments**: <% linear.attachment_count %>
<% if (linear.customer_ticket_count > 0) { %>**Customer Tickets**: <% linear.customer_ticket_count %><% } %>
```

### Example 2: Conditional Content

```markdown
<% if (linear.priority <= 2) { %>
## ⚠️ HIGH PRIORITY ISSUE
This issue requires immediate attention.
<% } %>

<% if (linear.labels.includes("bug")) { %>
## 🐛 Bug Report
### Steps to Reproduce
1. [Add steps here]

### Expected vs Actual Behavior
- **Expected**: 
- **Actual**: 
<% } %>
```

### Example 3: Dynamic Task List

```markdown
## Implementation Tasks

<% if (linear.description) { %>
### Requirements from Linear
<% linear.description %>
<% } %>

### Development Checklist
- [ ] Review requirements
- [ ] Write unit tests
- [ ] Implement feature
- [ ] Update documentation
<% if (linear.estimate > 5) { %>
- [ ] Schedule design review
- [ ] Perform load testing
<% } %>
```

## 🔧 Progressive Template Addition

The plugin adds templates progressively as issues move through phases:

```mermaid
graph LR
    P1[Planning] -->|01-prd.md<br/>02-architecture.md| P2[Pending]
    P2 -->|+ 03-task.md| P3[In Progress]
    P3 -->|+ 04-audit.md| P4[Review]
    P4 -->|same files| P5[Staging]
    P5 -->|+ 05-changelog.md| P6[Closed]
```

### Phase-Specific Templates

| Phase | New Templates Added | Purpose |
|-------|-------------------|----------|
| **Planning** | 01-prd.md, 02-architecture.md | Initial design docs |
| **Pending** | 03-task.md | Implementation planning |
| **In Progress** | 04-audit.md | Quality checklist |
| **Review** | None (uses In Progress) | Review phase |
| **Staging** | 05-changelog.md | Release documentation |
| **Closed** | None (archives all) | Historical record |

## 🎨 Custom Template Creation

### Creating a New Template

1. **Create template file** in `templates/kanban-template/`
2. **Add frontmatter** with template metadata
3. **Use Linear variables** for dynamic content
4. **Test with sample data**

### Template Best Practices

```markdown
---
# Template metadata (required)
template_type: custom_template
template_version: 1.0.0
---

# <% linear.identifier %>: <% linear.title %>

<!-- Always provide fallbacks for optional fields -->
**Project**: <% linear.project || "No project assigned" %>
**Labels**: <% linear.labels || "No labels" %>

<!-- Use conditional sections for specific issue types -->
<% if (linear.labels.includes("feature")) { %>
## Feature Specification
[Feature-specific content]
<% } %>

<!-- Include timestamps for tracking -->
*Generated: <% tp.date.now("YYYY-MM-DD HH:mm") %>*
```

## 🐛 Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| **Template variables not replaced** | Ensure Templater is enabled and configured |
| **`tp.date` not working** | Check Templater settings → Enable Syntax Highlighting |
| **Linear data missing** | Verify API connection and issue sync |
| **Wrong template used** | Check phase mapping in plugin settings |

### Debug Template Variables

Add this debug section to templates during development:

```markdown
<!-- DEBUG INFO (remove in production) -->
<details>
<summary>Debug Information</summary>

- Linear ID: <% linear.id %>
- Identifier: <% linear.identifier %>
- Phase: <% linear.phase %>
- State: <% linear.state %>
- Template Type: <% template_type %>
- Generated: <% tp.date.now() %>

Raw Linear Object:
```json
<% JSON.stringify(linear, null, 2) %>
```

</details>
```

## 📚 Advanced Features

### Template Inheritance

Templates can reference other templates:

```markdown
<!-- In 03-task.md -->
## Previous Documentation
- [[<% linear.identifier %>/01-prd|Requirements]]
- [[<% linear.identifier %>/02-architecture|Architecture]]
```

### Dynamic File Naming

The plugin generates files with this pattern:
```
{phase}/{identifier}/{number}-{template}.md
```

Example: `03-in-progress/ENG-123/01-prd.md`

### Template Commands

You can add Templater commands for user interaction:

```javascript
<% await tp.system.prompt("Additional notes?") %>
<% tp.system.clipboard() %>  // Paste from clipboard
<% tp.file.selection() %>     // Use selected text
```

## 🔗 Integration with Plugin

### How Templates Are Processed

1. **Plugin triggers** template generation based on phase
2. **Templater loads** the template file
3. **Linear data injected** into template context
4. **Templater processes** all `<% %>` tags
5. **Rendered content** saved to vault

### Customizing Phase Mappings

Edit `data.json` to modify phase-template mappings:

```json
{
  "phaseTemplateMapping": {
    "1": {
      "phase": "Planning",
      "requiredFiles": ["01-prd.md", "02-architecture.md"],
      "description": "Initial planning phase"
    }
  }
}
```

## 📖 References

- [Templater Documentation](https://silentvoid13.github.io/Templater/)
- [Linear API Documentation](https://developers.linear.app/docs/graphql/working-with-the-graphql-api)
- [Plugin README](README.md)

---

*Last Updated: 2025-10-05 | Compatible with: Templater v1.16+ | Linear SDK v60.0.0+*