# Linear GraphQL API Integration Guide

Comprehensive reference for integrating with Linear's GraphQL API for bidirectional synchronization.

**Last Updated:** 2025-10-05
**API Version:** Current (2025)
**Linear SDK:** @linear/sdk

---

## Table of Contents

1. [API Overview](#api-overview)
2. [Authentication](#authentication)
3. [Rate Limiting & Complexity](#rate-limiting--complexity)
4. [Entity Schema Reference](#entity-schema-reference)
5. [Core Queries](#core-queries)
6. [Mutations](#mutations)
7. [Pagination Patterns](#pagination-patterns)
8. [Filtering & Search](#filtering--search)
9. [Webhook Events](#webhook-events)
10. [Incremental Sync Strategy](#incremental-sync-strategy)
11. [Caching Strategies](#caching-strategies)
12. [Integration Recommendations](#integration-recommendations)

---

## API Overview

### Endpoint

```
https://api.linear.app/graphql
```

### Key Features

- **GraphQL-based**: Flexible queries, precise field selection
- **Real-time**: All mutations observed in real-time by clients
- **Introspection**: Full schema introspection support
- **Relay-style pagination**: Cursor-based with connections
- **Complexity-based rate limiting**: 250,000 points/hour (API key)

### Official Resources

- **Documentation**: https://linear.app/developers
- **GraphQL Explorer**: https://studio.apollographql.com/public/Linear-API
- **SDK**: https://www.npmjs.com/package/@linear/sdk
- **Schema Source**: https://github.com/linear/linear/blob/master/packages/sdk/src/schema.graphql

---

## Authentication

### API Key Authentication (Recommended for integrations)

```typescript
import { LinearClient } from '@linear/sdk';

const client = new LinearClient({
  apiKey: process.env.LINEAR_API_KEY,
});
```

**Rate Limits:**

- 1,500 requests per hour
- 250,000 complexity points per hour

### OAuth 2.0 (For multi-user applications)

```typescript
const client = new LinearClient({
  accessToken: userAccessToken,
});
```

**Rate Limits:**

- 500 requests per hour per user/app
- 200,000 complexity points per hour per user/app

### Headers

```http
POST https://api.linear.app/graphql
Content-Type: application/json
Authorization: Bearer YOUR_API_KEY

{
  "query": "{ viewer { id name } }"
}
```

### Best Practices

- Store API keys in environment variables, never in code
- Use OAuth for applications serving multiple users
- Implement token refresh for OAuth
- Never expose keys in client-side code

---

## Rate Limiting & Complexity

### Complexity Calculation

Linear uses **complexity-based rate limiting** to prevent expensive queries:

- **Each property**: 0.1 points
- **Each object**: 1 point
- **Connections**: Multiply children's points by pagination argument (default 50)
- **Score**: Rounded up to nearest integer

**Example:**

```graphql
query {
  issues(first: 100) {
    # Connection × 100
    nodes {
      # 1 point per node
      id # 0.1 point
      title # 0.1 point
      assignee {
        # 1 point
        name # 0.1 point
      }
    }
  }
}
```

**Complexity**: 100 × (1 + 0.1 + 0.1 + 1 + 0.1) = 130 points

### Rate Limit Headers

```http
X-RateLimit-Requests-Limit: 1500
X-RateLimit-Requests-Remaining: 1450
X-RateLimit-Requests-Reset: 1633024800

X-Complexity-Limit: 250000
X-Complexity-Remaining: 249500
X-Complexity-Reset: 1633024800
```

### Maximum Limits

- **Single query**: 10,000 complexity points max
- **Per hour**: 250,000 points (API key), 200,000 (OAuth)
- **Unauthenticated**: 10,000 points per hour per IP

### Best Practices

- Use filters to narrow queries instead of fetching all data
- Request only needed fields
- Specify pagination limits explicitly (avoid default 50)
- Use webhooks instead of polling
- Implement exponential backoff for rate limit errors

---

## Entity Schema Reference

### Issue

**Primary entity for tracking work items**

```typescript
interface Issue {
  // Identification
  id: string; // UUID
  identifier: string; // e.g., "ENG-123"
  number: number; // Sequential number
  url: string; // Linear URL

  // Content
  title: string;
  description: string; // Markdown
  descriptionData: string; // Prosemirror JSON

  // State & Workflow
  state: WorkflowState;
  stateId: string;
  priority: number; // 0-4 (0=None, 1=Urgent, 2=High, 3=Medium, 4=Low)
  priorityLabel: string; // "Urgent", "High", etc.

  // Assignment
  assignee?: User;
  assigneeId?: string;

  // Team & Project
  team: Team;
  teamId: string;
  project?: Project;
  projectId?: string;

  // Cycle (Sprint)
  cycle?: Cycle;
  cycleId?: string;

  // Dates
  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;
  startedAt?: DateTime;
  completedAt?: DateTime;
  canceledAt?: DateTime;
  autoArchivedAt?: DateTime;
  autoClosedAt?: DateTime;
  dueDate?: DateTime;
  estimate?: number; // Story points

  // Relations
  parent?: Issue; // Parent issue for subtasks
  parentId?: string;
  children: IssueConnection; // Subtasks
  relations: IssueRelationConnection; // Blocks, blocked by, duplicates, etc.

  // Labels
  labels: IssueLabelConnection;

  // Engagement
  comments: CommentConnection;
  attachments: AttachmentConnection;
  reactions: ReactionConnection;
  subscribers: UserConnection;

  // Metadata
  creator: User;
  creatorId: string;
  branchName: string; // Auto-generated git branch name
  customerTicketCount: number;

  // Custom Fields (Enterprise)
  customFields: JSONObject;
}
```

### WorkflowState

**Represents issue status within a team's workflow**

```typescript
interface WorkflowState {
  id: string;
  name: string; // e.g., "In Progress", "Done"
  description: string;
  color: string; // Hex color
  type: string; // "triage", "backlog", "unstarted", "started", "completed", "canceled"
  position: number; // Sort order

  team: Team;
  teamId: string;

  issues: IssueConnection;

  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;
}
```

### Team

**Organization unit for issues and projects**

```typescript
interface Team {
  id: string;
  key: string; // e.g., "ENG"
  name: string;
  description: string;
  icon: string; // Emoji
  color: string;

  organization: Organization;

  // Workflow
  states: WorkflowStateConnection;
  activeCycle?: Cycle;
  cycles: CycleConnection;

  // Content
  issues: IssueConnection;
  projects: ProjectConnection;
  labels: IssueLabelConnection;

  // Members
  members: UserConnection;

  // Settings
  private: boolean;
  timezone: string;
  cyclesEnabled: boolean;

  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;
}
```

### Project

**Collection of issues organized around a goal**

```typescript
interface Project {
  id: string;
  name: string;
  description: string;
  slugId: string;
  url: string;
  icon: string;
  color: string;

  // Status
  state: string; // "planned", "started", "paused", "completed", "canceled"
  health: string; // "onTrack", "atRisk", "offTrack"

  // Team & Ownership
  teams: TeamConnection;
  lead?: User;
  leadId?: string;
  members: UserConnection;

  // Content
  issues: IssueConnection;
  documents: DocumentConnection;
  projectUpdates: ProjectUpdateConnection;

  // Dates
  startDate?: DateTime;
  targetDate?: DateTime;
  createdAt: DateTime;
  updatedAt: DateTime;
  completedAt?: DateTime;
  canceledAt?: DateTime;
  archivedAt?: DateTime;

  // Metrics
  progress: number; // 0-1
  scope: number; // Total points

  // Roadmap/Initiative (Enterprise)
  initiative?: Initiative;
  initiativeId?: string;
}
```

### Cycle

**Sprint or iteration (if enabled for team)**

```typescript
interface Cycle {
  id: string;
  number: number;
  name: string;
  description: string;

  team: Team;
  teamId: string;

  // Dates
  startsAt: DateTime;
  endsAt: DateTime;
  completedAt?: DateTime;
  archivedAt?: DateTime;

  // Content
  issues: IssueConnection;
  uncompletedIssuesUponClose: IssueConnection;

  // Metrics
  progress: number; // 0-1
  completedIssueCount: number;
  issueCount: number;
  completedScopeHistory: number[];
  scopeHistory: number[];

  createdAt: DateTime;
  updatedAt: DateTime;
}
```

### User

**Team member or user**

```typescript
interface User {
  id: string;
  name: string;
  displayName: string;
  email: string;
  avatarUrl?: string;

  // Status
  active: boolean;
  admin: boolean;
  guest: boolean;

  // Organization
  organization: Organization;
  teams: TeamConnection;

  // Content
  assignedIssues: IssueConnection;
  createdIssues: IssueConnection;
  comments: CommentConnection;

  // Settings
  timezone: string;

  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;
}
```

### Comment

**Comment on an issue**

```typescript
interface Comment {
  id: string;
  body: string; // Markdown
  bodyData: string; // Prosemirror JSON

  issue: Issue;
  issueId: string;

  user: User;
  userId: string;

  // Threading
  parent?: Comment;
  parentId?: string;
  children: CommentConnection;

  // Engagement
  reactions: ReactionConnection;
  reactionData: JSONObject; // Summary grouped by emoji

  // State
  editedAt?: DateTime;
  resolvedAt?: DateTime;

  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;

  // External
  externalUser?: User;
  botActor?: string;
}
```

### Attachment

**File or link attached to an issue**

```typescript
interface Attachment {
  id: string;
  title: string;
  url: string;
  subtitle?: string;

  issue: Issue;
  issueId: string;

  creator: User;
  creatorId: string;

  // Metadata
  metadata: JSONObject;
  source?: string; // "github", "figma", etc.
  sourceType?: string;

  // Image metadata
  groupBySource: boolean;

  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;
}
```

### IssueLabel

**Label for categorizing issues**

```typescript
interface IssueLabel {
  id: string;
  name: string;
  description?: string;
  color: string; // Hex color

  team?: Team;
  teamId?: string;

  parent?: IssueLabel;
  parentId?: string;
  children: IssueLabelConnection;

  issues: IssueConnection;

  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;
}
```

### IssueRelation

**Relationship between issues (blocks, duplicates, etc.)**

```typescript
interface IssueRelation {
  id: string;
  type: string; // "blocks", "blocked", "duplicate", "related"

  issue: Issue;
  issueId: string;

  relatedIssue: Issue;
  relatedIssueId: string;

  createdAt: DateTime;
  updatedAt: DateTime;
  archivedAt?: DateTime;
}
```

### Organization

**Top-level workspace**

```typescript
interface Organization {
  id: string;
  name: string;
  urlKey: string;
  logoUrl?: string;

  teams: TeamConnection;
  users: UserConnection;

  // Settings
  roadmapEnabled: boolean;
  gitBranchFormat?: string;
  gitLinkbackMessagesEnabled: boolean;
  gitPublicLinkbackMessagesEnabled: boolean;

  createdAt: DateTime;
  updatedAt: DateTime;
}
```

---

## Core Queries

### Fetch All Issues (Excluding Canceled/Duplicate)

```typescript
// Using SDK
const issues = await client.issues({
  filter: {
    state: {
      type: {
        nin: ['canceled', 'duplicate'],
      },
    },
  },
});

const issuesList = issues.nodes;
```

```graphql
# GraphQL Query
query FetchAllIssues {
  issues(
    filter: { state: { type: { nin: ["canceled", "duplicate"] } } }
    first: 50
  ) {
    pageInfo {
      hasNextPage
      endCursor
    }
    edges {
      node {
        id
        identifier
        title
        description
        url

        state {
          id
          name
          type
          color
        }

        priority
        priorityLabel
        estimate
        dueDate

        assignee {
          id
          name
          email
          displayName
        }

        team {
          id
          key
          name
        }

        project {
          id
          name
        }

        cycle {
          id
          number
          name
          startsAt
          endsAt
        }

        labels {
          nodes {
            id
            name
            color
          }
        }

        createdAt
        updatedAt
        startedAt
        completedAt
      }
      cursor
    }
  }
}
```

### Fetch Team Issues

```typescript
// Using SDK
const team = await client.team(teamId);
const issues = await team.issues({
  filter: {
    state: {
      type: {
        nin: ['canceled', 'duplicate'],
      },
    },
  },
  orderBy: 'updatedAt',
});
```

```graphql
# GraphQL Query
query FetchTeamIssues($teamId: String!) {
  team(id: $teamId) {
    id
    name
    key

    issues(
      filter: { state: { type: { nin: ["canceled", "duplicate"] } } }
      orderBy: updatedAt
      first: 50
    ) {
      nodes {
        id
        identifier
        title
        state {
          name
        }
        assignee {
          name
        }
        updatedAt
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}
```

### Fetch Changed Issues (Incremental Sync)

```typescript
// Using SDK
const team = await client.team(teamId);
const sinceTimestamp = '2025-10-01T00:00:00Z';

const changedIssues = await team.issues({
  filter: {
    updatedAt: { gte: sinceTimestamp },
    state: {
      type: {
        nin: ['canceled', 'duplicate'],
      },
    },
  },
  orderBy: 'updatedAt',
});
```

```graphql
# GraphQL Query
query FetchChangedIssues($teamId: String!, $since: DateTime!) {
  team(id: $teamId) {
    issues(
      filter: {
        updatedAt: { gte: $since }
        state: { type: { nin: ["canceled", "duplicate"] } }
      }
      orderBy: updatedAt
    ) {
      nodes {
        id
        identifier
        updatedAt
        # ... other fields
      }
    }
  }
}
```

### Fetch Single Issue

```typescript
// Using SDK
const issue = await client.issue(issueId);

// Fetch detailed information
const state = await issue.state;
const assignee = await issue.assignee;
const team = await issue.team;
const labels = await issue.labels();
const comments = await issue.comments();
```

```graphql
# GraphQL Query
query FetchIssue($issueId: String!) {
  issue(id: $issueId) {
    id
    identifier
    title
    description
    url

    state {
      id
      name
      type
      color
    }

    assignee {
      id
      name
      email
    }

    team {
      id
      key
      name
    }

    labels {
      nodes {
        id
        name
        color
      }
    }

    comments {
      nodes {
        id
        body
        user {
          name
        }
        createdAt
      }
    }

    attachments {
      nodes {
        id
        title
        url
      }
    }

    relations {
      nodes {
        id
        type
        relatedIssue {
          identifier
          title
        }
      }
    }

    parent {
      identifier
      title
    }

    children {
      nodes {
        identifier
        title
        state {
          name
        }
      }
    }
  }
}
```

### Fetch Issue by Identifier

```typescript
// Using SDK
const identifier = 'ENG-123';
const [teamKey, numberStr] = identifier.split('-');
const number = parseInt(numberStr, 10);

const issues = await client.issues({
  filter: {
    number: { eq: number },
  },
});

// Find exact match
const issue = issues.nodes.find((i) => i.identifier === identifier);
```

```graphql
# GraphQL Query
query FetchIssueByIdentifier($number: Int!) {
  issues(filter: { number: { eq: $number } }) {
    nodes {
      id
      identifier
      title
      # ... other fields
    }
  }
}
```

### Fetch Workflow States

```typescript
// Using SDK
const states = await client.workflowStates();
const statesList = states.nodes;

// Or fetch for specific team
const team = await client.team(teamId);
const teamStates = await team.states();
```

```graphql
# GraphQL Query
query FetchWorkflowStates {
  workflowStates {
    nodes {
      id
      name
      description
      color
      type
      position

      team {
        id
        key
        name
      }
    }
  }
}

# Or for a specific team
query FetchTeamStates($teamId: String!) {
  team(id: $teamId) {
    states {
      nodes {
        id
        name
        type
        color
        position
      }
    }
  }
}
```

### Fetch Teams

```typescript
// Using SDK
const teams = await client.teams();
const teamsList = teams.nodes;
```

```graphql
# GraphQL Query
query FetchTeams {
  teams {
    nodes {
      id
      key
      name
      description
      icon
      color

      states {
        nodes {
          id
          name
          type
        }
      }

      members {
        nodes {
          id
          name
          email
        }
      }
    }
  }
}
```

### Fetch Users

```typescript
// Using SDK
const users = await client.users();

// Find user by name
const user = users.nodes.find(
  (u) => u.name === 'John Doe' || u.displayName === 'John Doe',
);
```

```graphql
# GraphQL Query
query FetchUsers {
  users {
    nodes {
      id
      name
      displayName
      email
      avatarUrl
      active
      admin

      teams {
        nodes {
          id
          key
          name
        }
      }
    }
  }
}
```

### Fetch Projects

```typescript
// Using SDK
const projects = await client.projects();

// Or for a specific team
const team = await client.team(teamId);
const teamProjects = await team.projects();
```

```graphql
# GraphQL Query
query FetchProjects {
  projects {
    nodes {
      id
      name
      description
      state
      health
      url

      lead {
        name
      }

      teams {
        nodes {
          key
          name
        }
      }

      startDate
      targetDate
      progress

      issues {
        nodes {
          identifier
          state {
            name
          }
        }
      }
    }
  }
}
```

### Fetch Cycles (Sprints)

```typescript
// Using SDK
const team = await client.team(teamId);
const cycles = await team.cycles();

// Get active cycle
const activeCycle = await team.activeCycle;
```

```graphql
# GraphQL Query
query FetchCycles($teamId: String!) {
  team(id: $teamId) {
    activeCycle {
      id
      number
      name
      startsAt
      endsAt
      progress

      issues {
        nodes {
          identifier
          title
        }
      }
    }

    cycles {
      nodes {
        id
        number
        name
        startsAt
        endsAt
        completedAt
        progress
        issueCount
        completedIssueCount
      }
    }
  }
}
```

### Viewer (Current User)

```typescript
// Using SDK
const viewer = await client.viewer;
const teams = await viewer.teams();
const assignedIssues = await viewer.assignedIssues();
```

```graphql
# GraphQL Query
query Viewer {
  viewer {
    id
    name
    displayName
    email

    organization {
      id
      name
      urlKey
    }

    teams {
      nodes {
        id
        key
        name
      }
    }

    assignedIssues {
      nodes {
        id
        identifier
        title
        state {
          name
        }
        dueDate
      }
    }
  }
}
```

---

## Mutations

### Create Issue

```typescript
// Using SDK
const teams = await client.teams();
const team = teams.nodes[0];

const issuePayload = await client.createIssue({
  teamId: team.id,
  title: 'New issue title',
  description: 'Issue description in markdown',
  priority: 2, // High priority
  estimate: 5, // Story points
  labelIds: ['label-id-1', 'label-id-2'],
  assigneeId: 'user-id',
  projectId: 'project-id',
  cycleId: 'cycle-id',
  dueDate: '2025-10-15',
});

if (issuePayload.success) {
  const issue = await issuePayload.issue;
  console.log(`Created issue: ${issue.identifier}`);
}
```

```graphql
# GraphQL Mutation
mutation CreateIssue($input: IssueCreateInput!) {
  issueCreate(input: $input) {
    success
    issue {
      id
      identifier
      title
      url
      state {
        name
      }
    }
  }
}

# Variables
{
  "input": {
    "teamId": "team-id",
    "title": "New issue title",
    "description": "Issue description",
    "priority": 2,
    "estimate": 5,
    "labelIds": ["label-id-1"],
    "assigneeId": "user-id",
    "projectId": "project-id",
    "dueDate": "2025-10-15"
  }
}
```

### Update Issue State

```typescript
// Using SDK
const result = await client.updateIssue(issueId, {
  stateId: newStateId,
});

if (result.success) {
  const issue = await result.issue;
  const state = await issue.state;
  console.log(`Updated to: ${state.name}`);
}
```

```graphql
# GraphQL Mutation
mutation UpdateIssueState($issueId: String!, $stateId: String!) {
  issueUpdate(id: $issueId, input: { stateId: $stateId }) {
    success
    issue {
      id
      identifier
      state {
        id
        name
        type
      }
    }
  }
}
```

### Update Issue (Multiple Fields)

```typescript
// Using SDK
const result = await client.updateIssue(issueId, {
  title: 'Updated title',
  description: 'Updated description',
  priority: 1,
  estimate: 8,
  dueDate: '2025-10-20',
  assigneeId: 'new-user-id',
  labelIds: ['label-1', 'label-2'],
});
```

```graphql
# GraphQL Mutation
mutation UpdateIssue($issueId: String!, $input: IssueUpdateInput!) {
  issueUpdate(id: $issueId, input: $input) {
    success
    issue {
      id
      identifier
      title
      description
      priority
      estimate
      dueDate
      assignee { name }
      labels { nodes { name } }
      updatedAt
    }
  }
}

# Variables
{
  "issueId": "issue-id",
  "input": {
    "title": "Updated title",
    "description": "Updated description",
    "priority": 1,
    "estimate": 8,
    "dueDate": "2025-10-20",
    "assigneeId": "user-id",
    "labelIds": ["label-1", "label-2"]
  }
}
```

### Update Priority

```typescript
// Using SDK
await client.updateIssue(issueId, { priority: 1 }); // Urgent
```

### Update Estimate

```typescript
// Using SDK
await client.updateIssue(issueId, { estimate: 5 });
```

### Update Due Date

```typescript
// Using SDK
await client.updateIssue(issueId, { dueDate: '2025-10-15' });

// Clear due date
await client.updateIssue(issueId, { dueDate: null });
```

### Update Assignee

```typescript
// Using SDK
await client.updateIssue(issueId, { assigneeId: userId });

// Unassign
await client.updateIssue(issueId, { assigneeId: null });
```

### Create Comment

```typescript
// Using SDK
const commentPayload = await client.createComment({
  issueId: issueId,
  body: 'Comment text in markdown',
  createAsUser: 'user-display-name', // Optional: bot integration
});

if (commentPayload.success) {
  const comment = await commentPayload.comment;
  console.log(`Created comment: ${comment.id}`);
}
```

```graphql
# GraphQL Mutation
mutation CreateComment($input: CommentCreateInput!) {
  commentCreate(input: $input) {
    success
    comment {
      id
      body
      createdAt
      user {
        name
      }
    }
  }
}

# Variables
{
  "input": {
    "issueId": "issue-id",
    "body": "Comment text in markdown"
  }
}
```

### Update Comment

```typescript
// Using SDK
const result = await client.updateComment(commentId, {
  body: 'Updated comment text',
});
```

```graphql
# GraphQL Mutation
mutation UpdateComment($commentId: String!, $body: String!) {
  commentUpdate(id: $commentId, input: { body: $body }) {
    success
    comment {
      id
      body
      editedAt
    }
  }
}
```

### Delete Comment

```typescript
// Using SDK
await client.deleteComment(commentId);
```

```graphql
# GraphQL Mutation
mutation DeleteComment($commentId: String!) {
  commentDelete(id: $commentId) {
    success
  }
}
```

### Create Attachment

```typescript
// Using SDK
const attachmentPayload = await client.createAttachment({
  issueId: issueId,
  title: 'Design mockup',
  url: 'https://example.com/design.png',
  subtitle: 'Figma design',
  iconUrl: 'https://example.com/icon.png',
});
```

```graphql
# GraphQL Mutation
mutation CreateAttachment($input: AttachmentCreateInput!) {
  attachmentCreate(input: $input) {
    success
    attachment {
      id
      title
      url
    }
  }
}

# Variables
{
  "input": {
    "issueId": "issue-id",
    "title": "Design mockup",
    "url": "https://example.com/design.png",
    "subtitle": "Figma design"
  }
}
```

### Add Label to Issue

```typescript
// Using SDK
// Labels are updated via updateIssue
const issue = await client.issue(issueId);
const currentLabels = await issue.labels();
const currentLabelIds = currentLabels.nodes.map((l) => l.id);

await client.updateIssue(issueId, {
  labelIds: [...currentLabelIds, newLabelId],
});
```

### Create Label

```typescript
// Using SDK
const labelPayload = await client.createIssueLabel({
  teamId: teamId,
  name: 'bug',
  color: '#ff0000',
  description: 'Bug reports',
});
```

```graphql
# GraphQL Mutation
mutation CreateLabel($input: IssueLabelCreateInput!) {
  issueLabelCreate(input: $input) {
    success
    issueLabel {
      id
      name
      color
    }
  }
}
```

### Create Project

```typescript
// Using SDK
const projectPayload = await client.createProject({
  name: 'New Project',
  description: 'Project description',
  teamIds: [teamId],
  leadId: userId,
  state: 'planned',
  targetDate: '2025-12-31',
});
```

```graphql
# GraphQL Mutation
mutation CreateProject($input: ProjectCreateInput!) {
  projectCreate(input: $input) {
    success
    project {
      id
      name
      url
    }
  }
}
```

### Archive Issue

```typescript
// Using SDK
await client.archiveIssue(issueId);
```

```graphql
# GraphQL Mutation
mutation ArchiveIssue($issueId: String!) {
  issueArchive(id: $issueId) {
    success
  }
}
```

### Unarchive Issue

```typescript
// Using SDK
await client.unarchiveIssue(issueId);
```

---

## Pagination Patterns

### Relay-Style Cursor Pagination

Linear uses **Relay-style cursor-based pagination** with `first/after` and `last/before` arguments.

**Default Behavior:** First 50 results returned without arguments.

### Forward Pagination (Most Common)

```typescript
// Using SDK
let hasMore = true;
let cursor: string | undefined = undefined;
const allIssues: Issue[] = [];

while (hasMore) {
  const result = await client.issues({
    first: 100,
    after: cursor,
    filter: {
      /* ... */
    },
  });

  allIssues.push(...result.nodes);

  hasMore = result.pageInfo.hasNextPage;
  cursor = result.pageInfo.endCursor;
}
```

```graphql
# GraphQL Query - Initial Request
query FetchIssues($after: String) {
  issues(first: 100, after: $after) {
    edges {
      node {
        id
        identifier
        title
      }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
      hasPreviousPage
      startCursor
    }
    nodes {
      # Shorthand for edges { node { ... } }
      id
      identifier
      title
    }
  }
}

# First request: { "after": null }
# Next request: { "after": "cursor-from-previous-response" }
```

### Backward Pagination

```typescript
// Using SDK
const result = await client.issues({
  last: 50,
  before: cursorFromEnd,
});
```

```graphql
query FetchIssuesBackward($before: String) {
  issues(last: 50, before: $before) {
    pageInfo {
      hasPreviousPage
      startCursor
    }
    nodes {
      id
      title
    }
  }
}
```

### Order By Updated At

```typescript
// Using SDK - Most recently updated first
const issues = await client.issues({
  orderBy: 'updatedAt',
  first: 50,
});
```

```graphql
query FetchRecentlyUpdated {
  issues(orderBy: updatedAt, first: 50) {
    nodes {
      id
      identifier
      updatedAt
    }
  }
}
```

### Include Archived Resources

```typescript
// Using SDK
const issues = await client.issues({
  includeArchived: true,
});
```

```graphql
query FetchWithArchived {
  issues(includeArchived: true) {
    nodes {
      id
      archivedAt
    }
  }
}
```

### PageInfo Structure

```typescript
interface PageInfo {
  hasNextPage: boolean; // More results after this page
  hasPreviousPage: boolean; // More results before this page
  endCursor: string; // Cursor for next page
  startCursor: string; // Cursor for previous page
}
```

---

## Filtering & Search

### Filter Operators

Linear supports comprehensive filtering with logical operators:

#### Comparison Operators

- `eq` - Equal
- `neq` - Not equal
- `gt` - Greater than
- `gte` - Greater than or equal
- `lt` - Less than
- `lte` - Less than or equal
- `in` - In array
- `nin` - Not in array
- `contains` - String contains (case-insensitive)
- `containsIgnoreCase` - String contains (explicitly case-insensitive)
- `startsWith` - String starts with
- `endsWith` - String ends with
- `null` - Is null (boolean)

#### Logical Operators

- `and` - All conditions must match
- `or` - Any condition must match

### Filter by State Type

```typescript
// Exclude canceled and duplicate
const issues = await client.issues({
  filter: {
    state: {
      type: {
        nin: ['canceled', 'duplicate'],
      },
    },
  },
});

// Only in-progress issues
const inProgress = await client.issues({
  filter: {
    state: {
      type: { eq: 'started' },
    },
  },
});
```

```graphql
query FilterByStateType {
  issues(filter: { state: { type: { nin: ["canceled", "duplicate"] } } }) {
    nodes {
      identifier
      state {
        name
        type
      }
    }
  }
}
```

### Filter by Assignee

```typescript
// Assigned to specific user
const issues = await client.issues({
  filter: {
    assignee: { id: { eq: userId } },
  },
});

// Unassigned issues
const unassigned = await client.issues({
  filter: {
    assignee: { null: true },
  },
});
```

```graphql
query FilterByAssignee($userId: String!) {
  issues(filter: { assignee: { id: { eq: $userId } } }) {
    nodes {
      identifier
      title
      assignee {
        name
      }
    }
  }
}
```

### Filter by Labels

```typescript
// Has specific label
const bugs = await client.issues({
  filter: {
    labels: {
      id: { eq: labelId },
    },
  },
});

// H of multiple labels
const tagged = await client.issues({
  filter: {
    labels: {
      id: { in: [labelId1, labelId2] },
    },
  },
});
```

```graphql
query FilterByLabel($labelId: String!) {
  issues(filter: { labels: { id: { eq: $labelId } } }) {
    nodes {
      identifier
      labels {
        nodes {
          name
        }
      }
    }
  }
}
```

### Filter by Priority

```typescript
// High priority or urgent
const urgent = await client.issues({
  filter: {
    priority: { in: [1, 2] }, // 1=Urgent, 2=High
  },
});
```

```graphql
query FilterByPriority {
  issues(filter: { priority: { in: [1, 2] } }) {
    nodes {
      identifier
      priority
      priorityLabel
    }
  }
}
```

### Filter by Date Range

```typescript
// Due this month
const dueThisMonth = await client.issues({
  filter: {
    dueDate: {
      gte: '2025-10-01',
      lt: '2025-11-01',
    },
  },
});

// Created in last 7 days
const recent = await client.issues({
  filter: {
    createdAt: {
      gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
  },
});
```

```graphql
query FilterByDateRange($startDate: DateTime!, $endDate: DateTime!) {
  issues(filter: { dueDate: { gte: $startDate, lt: $endDate } }) {
    nodes {
      identifier
      dueDate
    }
  }
}
```

### Filter by Team

```typescript
const teamIssues = await client.issues({
  filter: {
    team: { id: { eq: teamId } },
  },
});
```

### Filter by Project

```typescript
const projectIssues = await client.issues({
  filter: {
    project: { id: { eq: projectId } },
  },
});

// Issues not in any project
const noProject = await client.issues({
  filter: {
    project: { null: true },
  },
});
```

### Filter by Cycle

```typescript
const cycleIssues = await client.issues({
  filter: {
    cycle: { id: { eq: cycleId } },
  },
});
```

### Complex Filters with AND/OR

```typescript
// High priority bugs assigned to me
const myBugs = await client.issues({
  filter: {
    and: [
      { assignee: { id: { eq: myUserId } } },
      { priority: { in: [1, 2] } },
      { labels: { name: { contains: 'bug' } } },
    ],
  },
});

// Urgent OR overdue
const critical = await client.issues({
  filter: {
    or: [
      { priority: { eq: 1 } },
      { dueDate: { lt: new Date().toISOString() } },
    ],
  },
});
```

```graphql
query ComplexFilter($userId: String!) {
  issues(
    filter: {
      and: [
        { assignee: { id: { eq: $userId } } }
        { priority: { in: [1, 2] } }
        { labels: { name: { contains: "bug" } } }
      ]
    }
  ) {
    nodes {
      identifier
      title
      priority
    }
  }
}
```

### Search by Text

```typescript
// Search in title and description
const searchResults = await client.issueSearch('authentication bug');
```

```graphql
query SearchIssues($query: String!) {
  issueSearch(query: $query) {
    nodes {
      id
      identifier
      title
      description
    }
  }
}
```

### Filter Updated Since (Incremental Sync)

```typescript
const lastSync = '2025-10-05T10:00:00Z';

const changedIssues = await client.issues({
  filter: {
    updatedAt: { gte: lastSync },
  },
  orderBy: 'updatedAt',
});
```

```graphql
query IncrementalSync($since: DateTime!) {
  issues(filter: { updatedAt: { gte: $since } }, orderBy: updatedAt) {
    nodes {
      id
      identifier
      updatedAt
      # ... other fields
    }
  }
}
```

---

## Webhook Events

### Overview

Linear webhooks send HTTP POST requests to your configured URL when data changes occur.

**Endpoint Setup:** Configure in Linear Settings → API → Webhooks

### Supported Event Types

#### Data Change Events

- **Issue** - create, update, remove
- **Comment** - create, update, remove
- **Attachment** - create, update, remove
- **Project** - create, update, remove
- **ProjectUpdate** - create, update, remove
- **Cycle** - create, update, remove
- **Label** - create, update, remove
- **User** - create, update, remove (team membership)
- **Reaction** - create, remove
- **Document** - create, update, remove
- **Initiative** - create, update, remove (Enterprise)
- **InitiativeUpdate** - create, update, remove (Enterprise)
- **Customer** - create, update, remove
- **CustomerRequest** - create, update, remove

#### Convenience Events

- **IssueSLA** - breached, highRisk
- **OAuthAppRevoked** - app authorization revoked

### Webhook Payload Structure

```typescript
interface WebhookPayload {
  action: 'create' | 'update' | 'remove';
  type: string; // Entity type (e.g., 'Issue', 'Comment')
  createdAt: string; // ISO timestamp
  webhookTimestamp: number; // Unix timestamp (ms)
  webhookId: string; // Unique webhook ID
  organizationId: string;

  data: Record<string, any>; // Serialized entity
  url: string; // Linear URL for entity

  actor?: {
    id: string;
    type: 'user' | 'application';
    name: string;
  };

  updatedFrom?: Record<string, any>; // Previous values (update only)
}
```

### Example Payloads

#### Issue Created

```json
{
  "action": "create",
  "type": "Issue",
  "createdAt": "2025-10-05T14:32:00.000Z",
  "webhookTimestamp": 1728139920000,
  "webhookId": "wh_abc123",
  "organizationId": "org-id",
  "data": {
    "id": "issue-uuid",
    "identifier": "ENG-123",
    "title": "New feature request",
    "description": "Feature description",
    "priority": 2,
    "stateId": "state-uuid",
    "teamId": "team-uuid",
    "assigneeId": "user-uuid",
    "createdAt": "2025-10-05T14:32:00.000Z",
    "updatedAt": "2025-10-05T14:32:00.000Z"
  },
  "url": "https://linear.app/workspace/issue/ENG-123",
  "actor": {
    "id": "user-uuid",
    "type": "user",
    "name": "John Doe"
  }
}
```

#### Issue Updated

```json
{
  "action": "update",
  "type": "Issue",
  "createdAt": "2025-10-05T14:35:00.000Z",
  "data": {
    "id": "issue-uuid",
    "identifier": "ENG-123",
    "stateId": "new-state-uuid",
    "assigneeId": "new-user-uuid",
    "updatedAt": "2025-10-05T14:35:00.000Z"
  },
  "updatedFrom": {
    "stateId": "old-state-uuid",
    "assigneeId": "old-user-uuid",
    "updatedAt": "2025-10-05T14:32:00.000Z"
  },
  "url": "https://linear.app/workspace/issue/ENG-123",
  "actor": {
    "id": "user-uuid",
    "type": "user",
    "name": "Jane Smith"
  }
}
```

#### Comment Created

```json
{
  "action": "create",
  "type": "Comment",
  "createdAt": "2025-10-05T14:40:00.000Z",
  "data": {
    "id": "comment-uuid",
    "body": "This is a comment",
    "issueId": "issue-uuid",
    "userId": "user-uuid",
    "createdAt": "2025-10-05T14:40:00.000Z"
  },
  "url": "https://linear.app/workspace/issue/ENG-123#comment-abc",
  "actor": {
    "id": "user-uuid",
    "type": "user",
    "name": "Bob Jones"
  }
}
```

### Security: HMAC Signature Verification

**Critical:** Always verify webhook signatures to prevent spoofing.

#### Headers

```http
POST /webhook HTTP/1.1
Content-Type: application/json
Linear-Signature: a1b2c3d4e5f6...
Linear-Delivery: webhook-delivery-uuid
```

#### Node.js/TypeScript Implementation

```typescript
import crypto from 'crypto';
import express from 'express';

const LINEAR_WEBHOOK_SECRET = process.env.LINEAR_WEBHOOK_SECRET!;

function verifySignature(
  headerSignatureString: string,
  rawBody: Buffer,
): boolean {
  if (typeof headerSignatureString !== 'string') {
    return false;
  }

  const headerSignature = Buffer.from(headerSignatureString, 'hex');
  const computedSignature = crypto
    .createHmac('sha256', LINEAR_WEBHOOK_SECRET)
    .update(rawBody)
    .digest();

  // Use timing-safe comparison to prevent timing attacks
  return crypto.timingSafeEqual(computedSignature, headerSignature);
}

const app = express();

app.post(
  '/webhook',
  express.json({
    verify: (req: any, _res, buf) => {
      // Capture raw body for signature verification
      req.rawBody = buf;
    },
  }),
  (req: any, res) => {
    const signature = req.headers['linear-signature'] as string;

    if (!verifySignature(signature, req.rawBody)) {
      console.error('[Webhook] Invalid signature');
      return res.status(400).send('Invalid signature');
    }

    // Verify timestamp (within 60 seconds)
    const timestamp = req.body.webhookTimestamp;
    const now = Date.now();
    if (Math.abs(now - timestamp) > 60000) {
      console.error('[Webhook] Timestamp too old');
      return res.status(400).send('Timestamp too old');
    }

    // Process webhook
    const { action, type, data, updatedFrom } = req.body;

    console.log(`[Webhook] ${action} ${type}:`, data.id);

    // Handle different event types
    if (type === 'Issue') {
      handleIssueEvent(action, data, updatedFrom);
    } else if (type === 'Comment') {
      handleCommentEvent(action, data);
    }

    res.status(200).send('OK');
  },
);

function handleIssueEvent(action: string, data: any, updatedFrom?: any) {
  if (action === 'create') {
    console.log(`New issue created: ${data.identifier}`);
  } else if (action === 'update') {
    console.log(`Issue updated: ${data.identifier}`);
    if (updatedFrom?.stateId !== data.stateId) {
      console.log('  State changed');
    }
  } else if (action === 'remove') {
    console.log(`Issue removed: ${data.identifier}`);
  }
}

function handleCommentEvent(action: string, data: any) {
  if (action === 'create') {
    console.log(`New comment on issue: ${data.issueId}`);
  }
}
```

#### Netlify Functions Example

```typescript
import { createHmac } from 'crypto';

export default async (request: Request) => {
  const payload = await request.text();
  const signature = request.headers.get('linear-signature');

  // Verify signature
  const computedSignature = createHmac(
    'sha256',
    process.env.LINEAR_WEBHOOK_SECRET!,
  )
    .update(payload)
    .digest('hex');

  if (signature !== computedSignature) {
    return new Response('Invalid signature', { status: 400 });
  }

  // Parse payload
  const { action, type, data } = JSON.parse(payload);

  // Process webhook
  console.log(`Webhook: ${action} ${type}`);

  return new Response('OK', { status: 200 });
};
```

### IP Allowlist (Optional Additional Security)

Linear webhooks are sent from these IP addresses:

```
35.231.147.226
35.243.134.228
34.140.253.14
34.38.87.206
34.134.222.122
35.222.25.142
```

### Webhook Delivery

- **Retry Policy**: 3 attempts with exponential backoff
  - Initial attempt: immediate
  - Retry 1: after 1 minute
  - Retry 2: after 1 hour
  - Retry 3: after 6 hours
- **Timeout**: 10 seconds per request
- **Success Response**: HTTP 200-299
- **Failure**: Any other status code or timeout

### Best Practices

1. **Always verify signatures** - Use HMAC-SHA256 verification
2. **Validate timestamps** - Reject webhooks older than 60 seconds
3. **Return 200 quickly** - Process async if needed (queue pattern)
4. **Idempotent handlers** - Handle duplicate deliveries gracefully
5. **Error handling** - Log errors but return 200 to avoid retries
6. **Rate limiting** - Protect your endpoint from abuse
7. **Use webhooks, not polling** - More efficient and real-time

### Debugging Webhooks

Linear provides webhook delivery logs in the dashboard:

- Settings → API → Webhooks → View deliveries
- Shows request/response details, retry attempts, errors

---

## Incremental Sync Strategy

### Overview

For efficient bidirectional sync, use **incremental sync** instead of fetching all data on every sync.

**Key Pattern:** Track `updatedAt` timestamp and fetch only changes since last sync.

### Implementation Pattern

#### 1. Initial Full Sync

```typescript
async function performFullSync(teamId: string): Promise<void> {
  console.log('[Sync] Performing full sync...');

  const team = await client.team(teamId);
  const issues = await team.issues({
    filter: {
      state: {
        type: { nin: ['canceled', 'duplicate'] },
      },
    },
    orderBy: 'updatedAt',
  });

  // Process all issues
  for (const issue of issues.nodes) {
    await syncIssueToVault(issue);
  }

  // Store sync timestamp
  const lastSync = new Date().toISOString();
  await storeSyncTimestamp(teamId, lastSync);

  console.log(`[Sync] Full sync complete: ${issues.nodes.length} issues`);
}
```

#### 2. Incremental Sync

```typescript
async function performIncrementalSync(teamId: string): Promise<void> {
  const lastSync = await getLastSyncTimestamp(teamId);

  if (!lastSync) {
    return performFullSync(teamId);
  }

  console.log(`[Sync] Fetching changes since ${lastSync}...`);

  const team = await client.team(teamId);
  const changedIssues = await team.issues({
    filter: {
      updatedAt: { gte: lastSync },
      state: {
        type: { nin: ['canceled', 'duplicate'] },
      },
    },
    orderBy: 'updatedAt',
  });

  console.log(`[Sync] Found ${changedIssues.nodes.length} changed issues`);

  // Process changed issues
  for (const issue of changedIssues.nodes) {
    await syncIssueToVault(issue);
  }

  // Update sync timestamp
  const newSyncTime = new Date().toISOString();
  await storeSyncTimestamp(teamId, newSyncTime);
}
```

#### 3. Pagination for Large Syncs

```typescript
async function performIncrementalSyncWithPagination(
  teamId: string,
): Promise<void> {
  const lastSync = await getLastSyncTimestamp(teamId);
  const team = await client.team(teamId);

  let hasMore = true;
  let cursor: string | undefined = undefined;
  let totalProcessed = 0;

  while (hasMore) {
    const result = await team.issues({
      first: 100,
      after: cursor,
      filter: {
        updatedAt: { gte: lastSync },
        state: {
          type: { nin: ['canceled', 'duplicate'] },
        },
      },
      orderBy: 'updatedAt',
    });

    // Process batch
    for (const issue of result.nodes) {
      await syncIssueToVault(issue);
      totalProcessed++;
    }

    hasMore = result.pageInfo.hasNextPage;
    cursor = result.pageInfo.endCursor;

    console.log(`[Sync] Processed ${totalProcessed} issues...`);
  }

  await storeSyncTimestamp(teamId, new Date().toISOString());
  console.log(`[Sync] Complete: ${totalProcessed} issues synced`);
}
```

#### 4. Webhook-Based Sync (Most Efficient)

```typescript
// Webhook handler
app.post('/webhook', async (req, res) => {
  // Verify signature (see Webhook section)

  const { action, type, data } = req.body;

  if (type === 'Issue') {
    if (action === 'create' || action === 'update') {
      // Queue sync for this specific issue
      await queueIssueSync(data.id);
    } else if (action === 'remove') {
      await removeIssueFromVault(data.id);
    }
  }

  res.status(200).send('OK');
});

// Process sync queue
async function processIssueSync(issueId: string): Promise<void> {
  const issue = await client.issue(issueId);

  if (issue) {
    await syncIssueToVault(issue);
  }
}
```

### Hybrid Strategy (Recommended)

Combine webhooks with periodic incremental sync:

```typescript
class SyncOrchestrator {
  private syncInterval = 5 * 60 * 1000; // 5 minutes

  async start(): Promise<void> {
    // Initial full sync
    await this.performFullSync();

    // Set up webhook handler
    this.setupWebhookHandler();

    // Periodic incremental sync (backup for missed webhooks)
    setInterval(() => {
      this.performIncrementalSync();
    }, this.syncInterval);
  }

  private async performFullSync(): Promise<void> {
    // Implementation from above
  }

  private async performIncrementalSync(): Promise<void> {
    // Implementation from above
  }

  private setupWebhookHandler(): void {
    // Webhook handler that queues specific issue syncs
  }
}
```

### Handling Conflicts

```typescript
interface SyncConflict {
  issueId: string;
  localUpdatedAt: Date;
  remoteUpdatedAt: Date;
  field: string;
  localValue: any;
  remoteValue: any;
}

async function detectConflicts(
  issue: Issue,
  localMetadata: IssueMetadata,
): Promise<SyncConflict[]> {
  const conflicts: SyncConflict[] = [];

  // Compare timestamps
  const remoteUpdated = new Date(issue.updatedAt);
  const localUpdated = localMetadata.last_sync
    ? new Date(localMetadata.last_sync)
    : new Date(0);

  // If both changed since last sync
  if (remoteUpdated > localUpdated && localHasChanges(localMetadata)) {
    // Detect field-level conflicts
    if (localMetadata.linear_state !== (await issue.state).name) {
      conflicts.push({
        issueId: issue.id,
        localUpdatedAt: localUpdated,
        remoteUpdatedAt: remoteUpdated,
        field: 'state',
        localValue: localMetadata.linear_state,
        remoteValue: (await issue.state).name,
      });
    }
  }

  return conflicts;
}

// Conflict resolution strategies
enum ConflictResolution {
  LOCAL_WINS, // Use local change
  REMOTE_WINS, // Use remote change
  NEWEST_WINS, // Use most recent change
  MANUAL, // Require user intervention
}

async function resolveConflict(
  conflict: SyncConflict,
  strategy: ConflictResolution,
): Promise<void> {
  switch (strategy) {
    case ConflictResolution.REMOTE_WINS:
      await updateLocalFromRemote(conflict);
      break;
    case ConflictResolution.LOCAL_WINS:
      await updateRemoteFromLocal(conflict);
      break;
    case ConflictResolution.NEWEST_WINS:
      if (conflict.remoteUpdatedAt > conflict.localUpdatedAt) {
        await updateLocalFromRemote(conflict);
      } else {
        await updateRemoteFromLocal(conflict);
      }
      break;
    case ConflictResolution.MANUAL:
      await notifyUserOfConflict(conflict);
      break;
  }
}
```

### Sync State Tracking

```typescript
interface SyncState {
  teamId: string;
  lastFullSync: string; // ISO timestamp
  lastIncrementalSync: string; // ISO timestamp
  lastWebhookReceived: string; // ISO timestamp
  syncedIssueCount: number;
  conflictCount: number;
  errorCount: number;
}

class SyncStateManager {
  private state: Map<string, SyncState> = new Map();

  async updateLastSync(teamId: string): Promise<void> {
    const current = this.state.get(teamId) || this.createInitialState(teamId);
    current.lastIncrementalSync = new Date().toISOString();
    this.state.set(teamId, current);
    await this.persist();
  }

  async getLastSyncTime(teamId: string): Promise<string | null> {
    const state = this.state.get(teamId);
    return state?.lastIncrementalSync || null;
  }

  async recordConflict(teamId: string): Promise<void> {
    const state = this.state.get(teamId);
    if (state) {
      state.conflictCount++;
      await this.persist();
    }
  }

  private createInitialState(teamId: string): SyncState {
    return {
      teamId,
      lastFullSync: new Date().toISOString(),
      lastIncrementalSync: new Date().toISOString(),
      lastWebhookReceived: new Date().toISOString(),
      syncedIssueCount: 0,
      conflictCount: 0,
      errorCount: 0,
    };
  }

  private async persist(): Promise<void> {
    // Save to data.json or database
  }
}
```

---

## Caching Strategies

### Current Implementation (5-Minute Cache)

The existing `LinearClient` implements 5-minute response caching:

```typescript
class LinearClient {
  private cache = new Map<string, CacheEntry<unknown>>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  private async getCached<T>(
    key: string,
    fetcher: () => Promise<T>,
  ): Promise<T> {
    const cached = this.cache.get(key) as CacheEntry<T> | undefined;
    const now = Date.now();

    if (cached && cached.expires > now) {
      return cached.data;
    }

    const data = await fetcher();
    this.cache.set(key, {
      data,
      expires: now + this.CACHE_TTL,
    });

    return data;
  }
}
```

### Cache Invalidation Strategy

#### Selective Invalidation

```typescript
// Invalidate after mutations
async updateIssueState(issueId: string, stateId: string): Promise<void> {
  await this.sdk.updateIssue(issueId, { stateId });

  // Invalidate affected caches
  this.cache.delete('all-issues');
  this.cache.delete(`issue-${issueId}`);
  this.cache.delete(`team-issues-${teamId}`);

  // Invalidate changed-issues caches (have timestamps in keys)
  for (const key of this.cache.keys()) {
    if (key.startsWith(`changed-${teamId}-`)) {
      this.cache.delete(key);
    }
  }
}
```

#### Time-Based Invalidation (Current)

```typescript
interface CacheEntry<T> {
  data: T;
  expires: number; // Timestamp when cache expires
}

// Automatically expires after TTL
if (cached && cached.expires > Date.now()) {
  return cached.data; // Use cache
}
// Otherwise fetch fresh data
```

### Cache Key Strategy

```typescript
// Current cache keys in use
const CACHE_KEYS = {
  // Lists (invalidate on any relevant mutation)
  ALL_ISSUES: 'all-issues',
  WORKFLOW_STATES: 'workflow-states',
  TEAMS: 'teams',

  // Team-specific (include team ID)
  TEAM_ISSUES: (teamId: string) => `team-issues-${teamId}`,
  TEAM_CONFIG: (teamId: string) => `team-config-${teamId}`,

  // Time-based queries (include timestamp)
  CHANGED_ISSUES: (teamId: string, since: string) =>
    `changed-${teamId}-${since}`,

  // Single entities (include entity ID)
  ISSUE: (issueId: string) => `issue-${issueId}`,
  ISSUE_BY_IDENTIFIER: (identifier: string) => `issue-${identifier}`,

  // Lookups (include search term)
  USER_BY_NAME: (name: string) => `user-${name}`,
  STATE_BY_NAME: (teamId: string, name: string) => `state-${teamId}-${name}`,
};
```

### Recommended Cache TTLs by Entity

```typescript
const CACHE_TTL_CONFIG = {
  // Frequently changing
  issues: 5 * 60 * 1000, // 5 minutes
  comments: 2 * 60 * 1000, // 2 minutes

  // Moderately changing
  projects: 15 * 60 * 1000, // 15 minutes
  cycles: 15 * 60 * 1000, // 15 minutes

  // Infrequently changing
  workflowStates: 60 * 60 * 1000, // 1 hour
  teams: 60 * 60 * 1000, // 1 hour
  users: 30 * 60 * 1000, // 30 minutes
  labels: 30 * 60 * 1000, // 30 minutes

  // Rarely changing
  organization: 24 * 60 * 60 * 1000, // 24 hours
};
```

### Advanced: Multi-Tier Caching

```typescript
class MultiTierCache {
  private memoryCache = new Map<string, CacheEntry<any>>();
  private persistentCache: Map<string, any>; // File or DB

  async get<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttl: number,
  ): Promise<T> {
    // Try memory cache first (fastest)
    const memCached = this.memoryCache.get(key);
    if (memCached && memCached.expires > Date.now()) {
      return memCached.data;
    }

    // Try persistent cache (medium speed)
    const diskCached = await this.persistentCache.get(key);
    if (diskCached && diskCached.expires > Date.now()) {
      // Populate memory cache
      this.memoryCache.set(key, diskCached);
      return diskCached.data;
    }

    // Fetch fresh data (slowest)
    const data = await fetcher();
    const entry = {
      data,
      expires: Date.now() + ttl,
    };

    // Populate both caches
    this.memoryCache.set(key, entry);
    await this.persistentCache.set(key, entry);

    return data;
  }
}
```

### Cache Warming

```typescript
// Pre-populate cache on startup
async function warmCache(): Promise<void> {
  console.log('[Cache] Warming cache...');

  // Fetch commonly-used data in parallel
  await Promise.all([
    client.fetchTeams(),
    client.fetchWorkflowStates(),
    client.fetchAllIssues(),
  ]);

  console.log('[Cache] Cache warmed');
}
```

---

## Integration Recommendations

### 1. Initial Setup

```typescript
import { LinearClient } from '@linear/sdk';

// Initialize client
const client = new LinearClient({
  apiKey: process.env.LINEAR_API_KEY,
});

// Verify connection
async function testConnection(): Promise<boolean> {
  try {
    const viewer = await client.viewer;
    console.log(`Connected as: ${viewer.name}`);
    return true;
  } catch (error) {
    console.error('Failed to connect to Linear:', error);
    return false;
  }
}
```

### 2. Fetch Complete Issue Data

```typescript
async function fetchCompleteIssue(issueId: string) {
  const issue = await client.issue(issueId);

  // Await all relations in parallel
  const [state, assignee, team, labels, project, cycle, comments, attachments] =
    await Promise.all([
      issue.state,
      issue.assignee,
      issue.team,
      issue.labels(),
      issue.project,
      issue.cycle,
      issue.comments(),
      issue.attachments(),
    ]);

  return {
    // Core fields
    id: issue.id,
    identifier: issue.identifier,
    title: issue.title,
    description: issue.description || '',
    url: issue.url,

    // State
    state: state.name,
    state_type: state.type,
    state_color: state.color,

    // Assignment
    assignee: assignee?.name || '',
    assignee_email: assignee?.email || '',

    // Team
    team_id: team.id,
    team_name: team.name,
    team_key: team.key,

    // Priority & Estimate
    priority: issue.priority || 0,
    priority_name: issue.priorityLabel || 'None',
    estimate: issue.estimate || 0,

    // Dates
    due_date: issue.dueDate || '',
    created_at: issue.createdAt,
    updated_at: issue.updatedAt,
    started_at: issue.startedAt || '',
    completed_at: issue.completedAt || '',

    // Labels
    labels: labels.nodes.map((l) => l.name).join(', '),

    // Project
    project: project?.name || '',
    project_url: project?.url || '',

    // Cycle
    cycle_number: cycle?.number || 0,
    cycle_starts_at: cycle?.startsAt || '',
    cycle_ends_at: cycle?.endsAt || '',

    // Engagement
    comment_count: comments.nodes.length,
    attachment_count: attachments.nodes.length,

    // Branch name
    branch_name: issue.branchName || '',
  };
}
```

### 3. Bidirectional Sync Flow

```typescript
class BidirectionalSync {
  constructor(private client: LinearClient, private vault: VaultAdapter) {}

  // Linear → Vault
  async syncFromLinear(teamId: string): Promise<void> {
    const lastSync = await this.getLastSync(teamId);
    const team = await this.client.team(teamId);

    const issues = await team.issues({
      filter: {
        updatedAt: { gte: lastSync },
      },
      orderBy: 'updatedAt',
    });

    for (const issue of issues.nodes) {
      const issueData = await this.fetchCompleteIssue(issue.id);
      await this.vault.updateIssueFile(issueData);
    }

    await this.saveLastSync(teamId);
  }

  // Vault → Linear
  async syncToLinear(issueId: string, changes: any): Promise<void> {
    // Prevent sync loops
    if (this.isRecentlySynced(issueId)) {
      return;
    }

    // Update Linear
    await this.client.updateIssue(issueId, changes);

    // Mark as synced
    this.markSynced(issueId);
  }

  // Detect conflicts
  async detectConflicts(issueId: string): Promise<boolean> {
    const localData = await this.vault.getIssueMetadata(issueId);
    const remoteIssue = await this.client.issue(issueId);

    const localUpdate = new Date(localData.last_sync || 0);
    const remoteUpdate = new Date(remoteIssue.updatedAt);

    // Both changed since last sync
    return remoteUpdate > localUpdate && this.hasLocalChanges(localData);
  }
}
```

### 4. Error Handling & Retry

```typescript
class ResilientLinearClient {
  constructor(private client: LinearClient) {}

  async withRetry<T>(operation: () => Promise<T>, maxRetries = 3): Promise<T> {
    let lastError: Error;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;

        // Check if retryable
        if (this.isRetryable(error)) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          await this.sleep(delay);
          continue;
        }

        throw error;
      }
    }

    throw lastError!;
  }

  private isRetryable(error: any): boolean {
    const message = error.message?.toLowerCase() || '';

    return (
      message.includes('rate limit') ||
      message.includes('429') ||
      message.includes('network') ||
      message.includes('timeout') ||
      message.includes('500') ||
      message.includes('502') ||
      message.includes('503')
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
```

### 5. Monitoring & Observability

```typescript
interface SyncMetrics {
  totalIssuesSynced: number;
  totalErrors: number;
  totalConflicts: number;
  lastSyncDuration: number;
  apiRequestCount: number;
  cacheHitRate: number;
}

class SyncMonitor {
  private metrics: SyncMetrics = {
    totalIssuesSynced: 0,
    totalErrors: 0,
    totalConflicts: 0,
    lastSyncDuration: 0,
    apiRequestCount: 0,
    cacheHitRate: 0,
  };

  async trackSync(operation: () => Promise<void>): Promise<void> {
    const start = Date.now();

    try {
      await operation();
      this.metrics.lastSyncDuration = Date.now() - start;
    } catch (error) {
      this.metrics.totalErrors++;
      throw error;
    }
  }

  recordConflict(): void {
    this.metrics.totalConflicts++;
  }

  recordApiRequest(): void {
    this.metrics.apiRequestCount++;
  }

  getMetrics(): SyncMetrics {
    return { ...this.metrics };
  }
}
```

### 6. Rate Limit Management

```typescript
class RateLimitManager {
  private requestsRemaining = 1500;
  private complexityRemaining = 250000;
  private resetTime = Date.now() + 3600000;

  updateFromHeaders(headers: any): void {
    this.requestsRemaining =
      parseInt(headers['x-ratelimit-requests-remaining']) ||
      this.requestsRemaining;
    this.complexityRemaining =
      parseInt(headers['x-complexity-remaining']) || this.complexityRemaining;
    this.resetTime =
      parseInt(headers['x-ratelimit-requests-reset']) * 1000 || this.resetTime;
  }

  async waitIfNeeded(): Promise<void> {
    // If close to limit, wait
    if (this.requestsRemaining < 10 || this.complexityRemaining < 1000) {
      const waitTime = this.resetTime - Date.now();
      if (waitTime > 0) {
        console.log(`[Rate Limit] Waiting ${waitTime}ms for reset...`);
        await this.sleep(waitTime);
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
```

### 7. Webhook Queue Pattern

```typescript
class WebhookQueue {
  private queue: Array<{ issueId: string; priority: number }> = [];
  private processing = false;

  async enqueue(issueId: string, priority = 0): Promise<void> {
    this.queue.push({ issueId, priority });
    this.queue.sort((a, b) => b.priority - a.priority);

    if (!this.processing) {
      this.processQueue();
    }
  }

  private async processQueue(): Promise<void> {
    this.processing = true;

    while (this.queue.length > 0) {
      const item = this.queue.shift()!;

      try {
        await this.syncIssue(item.issueId);
      } catch (error) {
        console.error(`Failed to sync ${item.issueId}:`, error);
        // Re-queue with lower priority
        this.queue.push({ ...item, priority: item.priority - 1 });
      }

      // Small delay to avoid overwhelming system
      await this.sleep(100);
    }

    this.processing = false;
  }

  private async syncIssue(issueId: string): Promise<void> {
    // Sync logic
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
```

---

## Summary

### Quick Reference

| Feature               | Endpoint/Pattern                                    |
| --------------------- | --------------------------------------------------- |
| **GraphQL API**       | `https://api.linear.app/graphql`                    |
| **Authentication**    | API Key or OAuth 2.0 in Authorization header        |
| **Rate Limits**       | 1,500 req/hr, 250,000 complexity/hr (API key)       |
| **Pagination**        | Relay-style cursor-based (first/after, last/before) |
| **Default Page Size** | 50 items                                            |
| **Ordering**          | createdAt (default) or updatedAt                    |
| **Filtering**         | Comprehensive with and/or/comparison operators      |
| **Webhooks**          | HMAC-SHA256 signed, 3 retry attempts                |
| **SDK**               | @linear/sdk (TypeScript)                            |

### Best Practices Summary

1. **Use webhooks, not polling** - More efficient and real-time
2. **Implement incremental sync** - Track updatedAt, fetch only changes
3. **Cache strategically** - 5-min for issues, 1-hour for states/teams
4. **Filter at the API** - Don't fetch all data and filter locally
5. **Request only needed fields** - Reduces complexity and bandwidth
6. **Verify webhook signatures** - Always use HMAC verification
7. **Handle rate limits** - Exponential backoff, monitor headers
8. **Resolve conflicts gracefully** - Timestamp-based or manual resolution
9. **Use pagination for large datasets** - Batch processing with cursors
10. **Monitor and log** - Track metrics, errors, performance

### Common Gotchas

- **Raw body for webhooks**: Use raw request body for signature verification, not re-stringified JSON
- **Awaiting relations**: Linear SDK returns promises for relations, must await them
- **Cache invalidation**: Invalidate all-issues and team-issues caches after mutations
- **State type vs name**: State has both `type` (lifecycle phase) and `name` (custom label)
- **Complexity calculation**: Connections multiply, so `first: 100` can be expensive
- **Webhook retries**: Return 200 quickly, process async to avoid timeout retries
- **Timestamp precision**: Use ISO 8601 strings, not Unix timestamps for filters

---

## Next Steps

1. **Set up authentication**: Configure API key or OAuth
2. **Test connection**: Verify with viewer query
3. **Implement incremental sync**: Track timestamps, fetch changes
4. **Set up webhooks**: Configure endpoint, verify signatures
5. **Build conflict resolution**: Handle simultaneous changes
6. **Monitor performance**: Track metrics, rate limits, errors
7. **Optimize caching**: Tune TTLs based on usage patterns

---

**Resources:**

- Linear Developers: https://linear.app/developers
- Apollo Studio Explorer: https://studio.apollographql.com/public/Linear-API
- Linear SDK GitHub: https://github.com/linear/linear
- GraphQL Specification: https://graphql.org
