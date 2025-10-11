# Automation Stack Integration Guide

> **How the Linear Sync Plugin integrates with the broader automation infrastructure**

## 📋 Overview

The Linear Sync Plugin is part of a comprehensive automation stack that includes n8n workflows, Cyrus AI agent, MCP servers, and Docker services. This guide covers integration points and configuration.

## 🏗️ Architecture Overview

```mermaid
graph TB
    subgraph "Linear Platform"
        LI[Linear Issues]
        LW[Linear Webhooks]
        LA[Linear API]
    end
    
    subgraph "Automation Stack"
        N8N[n8n Workflows<br/>:5678]
        CA[Cyrus Agent<br/>:3456]
        CP[Cyrus Proxy<br/>:8787]
        PG[(PostgreSQL<br/>:5432)]
    end
    
    subgraph "MCP Servers"
        OM[Obsidian MCP<br/>:8080]
        LM[Linear MCP]
        PM[PostgreSQL MCP<br/>:3001]
    end
    
    subgraph "Obsidian"
        LS[Linear Sync Plugin]
        VT[Vault + Templates]
        TK[TRACKER.md]
    end
    
    LW -->|Webhooks| CP
    CP --> N8N
    N8N --> CA
    CA <--> LA
    
    N8N --> OM
    OM <--> VT
    
    LS <--> LA
    LS <--> VT
    LS --> TK
    
    N8N --> PG
    PM --> PG
    
    LM <--> LA
    
    style N8N fill:#FF6B6B
    style CA fill:#4ECDC4
    style LS fill:#7C3AED
    style PG fill:#45B7D1
```

## 🐳 Docker Services

### Service Overview

All automation services run in Docker containers:

```yaml
# docs/automation/docker-compose.yml
services:
  postgres:
    container_name: automation-postgres
    image: postgres:16
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: n8n
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: n8n
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U n8n"]
      interval: 10s
      timeout: 5s
      retries: 5

  n8n:
    container_name: automation-n8n
    image: n8nio/n8n:latest
    ports:
      - "5678:5678"
    environment:
      - N8N_BASIC_AUTH_ACTIVE=true
      - N8N_BASIC_AUTH_USER=${N8N_USER}
      - N8N_BASIC_AUTH_PASSWORD=${N8N_PASSWORD}
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_DATABASE=n8n
      - DB_POSTGRESDB_USER=n8n
      - DB_POSTGRESDB_PASSWORD=${POSTGRES_PASSWORD}
    depends_on:
      postgres:
        condition: service_healthy

  cyrus-agent:
    container_name: automation-cyrus-agent
    build: ./ai/cyrus
    ports:
      - "3456:3456"
    environment:
      - LINEAR_API_KEY=${LINEAR_API_KEY}
      - LINEAR_WEBHOOK_SECRET=${LINEAR_WEBHOOK_SECRET}
      - DATABASE_URL=postgresql://n8n:${POSTGRES_PASSWORD}@postgres:5432/n8n
    depends_on:
      - postgres

  cyrus-proxy:
    container_name: automation-cyrus-proxy
    build: ./ai/cyrus-proxy
    ports:
      - "8787:8787"
    environment:
      - WORKER_ENV=production
      - LINEAR_WEBHOOK_SECRET=${LINEAR_WEBHOOK_SECRET}
    depends_on:
      - cyrus-agent
```

### Starting Services

```bash
# Navigate to automation directory
cd docs/automation

# Start all services
docker compose up -d

# Check service status
docker compose ps

# View logs
docker compose logs -f [service-name]

# Stop services
docker compose down
```

## 🔄 n8n Workflow Integration

### Linear Webhook Processing

n8n workflows handle Linear webhooks for real-time synchronization:

```javascript
// n8n Webhook Node Configuration
{
  "webhookMethod": "POST",
  "webhookPath": "linear-sync",
  "responseMode": "onReceived",
  "responseData": "allEntries"
}

// Workflow Triggers
- Issue created
- Issue updated
- Issue state changed
- Issue moved between projects
- Comment added
```

### Obsidian Integration Workflow

```mermaid
sequenceDiagram
    participant L as Linear
    participant W as Webhook
    participant N as n8n
    participant O as Obsidian MCP
    participant V as Vault
    
    L->>W: Issue Update
    W->>N: Webhook Event
    N->>N: Process Event
    N->>O: Update Request
    O->>V: File Operations
    O-->>N: Confirmation
    N-->>W: Response
```

### Example n8n Workflow

```json
{
  "name": "Linear to Obsidian Sync",
  "nodes": [
    {
      "type": "n8n-nodes-base.webhook",
      "name": "Linear Webhook",
      "webhookPath": "linear-sync",
      "httpMethod": "POST"
    },
    {
      "type": "n8n-nodes-base.if",
      "name": "Check Event Type",
      "conditions": {
        "string": [
          {
            "value1": "={{$json[\"action\"]}}",
            "operation": "equals",
            "value2": "update"
          }
        ]
      }
    },
    {
      "type": "n8n-nodes-base.httpRequest",
      "name": "Call Obsidian MCP",
      "requestMethod": "POST",
      "url": "http://obsidian-mcp:8080/update-issue",
      "jsonParameters": true,
      "options": {
        "bodyParameters": {
          "issueId": "={{$json[\"data\"][\"id\"]}}",
          "state": "={{$json[\"data\"][\"state\"][\"name\"]}}",
          "title": "={{$json[\"data\"][\"title\"]}}"
        }
      }
    }
  ]
}
```

## 🤖 Cyrus AI Agent Integration

### Overview

Cyrus is an AI agent that enhances Linear automation:

- **Intelligent issue routing** based on content analysis
- **Automated responses** to common queries
- **Smart labeling** and categorization
- **Priority detection** from issue descriptions

### Configuration

```yaml
# Cyrus Agent Environment Variables
LINEAR_API_KEY: "lin_api_..."
LINEAR_WEBHOOK_SECRET: "webhook_secret_..."
OPENAI_API_KEY: "sk-..."
DATABASE_URL: "postgresql://..."
```

### Integration Points

```javascript
// Cyrus processes Linear events
POST http://localhost:3456/webhook/linear
{
  "action": "create",
  "data": {
    "id": "issue-id",
    "title": "Bug: Application crashes",
    "description": "...",
    "team": { "key": "ENG" }
  }
}

// Cyrus analyzes and enhances
{
  "suggested_labels": ["bug", "critical"],
  "suggested_priority": 1,
  "suggested_assignee": "backend-team",
  "analysis": {
    "sentiment": "urgent",
    "category": "bug",
    "affected_component": "authentication"
  }
}
```

## 🔌 MCP Server Connections

### Obsidian MCP Server

Provides programmatic access to vault operations:

```javascript
// Available endpoints
GET  /vault/files           // List vault files
GET  /vault/file/:path      // Read file content
POST /vault/file/:path      // Create/update file
DELETE /vault/file/:path    // Delete file
POST /vault/search          // Search vault content

// Example: Update issue file
POST http://localhost:8080/vault/file/kanban/03-in-progress/ENG-123/01-prd.md
{
  "content": "# PRD: ENG-123\n...",
  "frontmatter": {
    "linear_state": "In Progress",
    "last_sync": "2024-08-29T10:00:00Z"
  }
}
```

### Linear MCP Server

Provides Linear API access for automation:

```javascript
// Available tools
mcp__linear__list_issues
mcp__linear__get_issue
mcp__linear__create_issue
mcp__linear__update_issue
mcp__linear__list_comments
mcp__linear__create_comment
```

### PostgreSQL MCP Server

Database access for automation data:

```javascript
// Query automation metrics
POST http://localhost:3001/query
{
  "sql": "SELECT * FROM sync_history WHERE status = 'success' ORDER BY timestamp DESC LIMIT 10"
}
```

## 🔐 Environment Configuration

### Required Environment Variables

Create `.env` file in `docs/automation/`:

```bash
# Linear Configuration
LINEAR_API_KEY=lin_api_...
LINEAR_WEBHOOK_SECRET=webhook_secret_...
LINEAR_TEAM_ID=team-uuid

# Database
POSTGRES_USER=n8n
POSTGRES_PASSWORD=secure_password
POSTGRES_DB=n8n

# n8n
N8N_BASIC_AUTH_USER=admin
N8N_BASIC_AUTH_PASSWORD=admin_password
N8N_ENCRYPTION_KEY=encryption_key_32_chars

# Cyrus AI (optional)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Cloudflare Tunnel (optional for HTTPS)
CLOUDFLARE_TUNNEL_TOKEN=token_...
```

## 📊 Monitoring & Logging

### Service Health Checks

```bash
# Check all services
curl http://localhost:5678/healthz        # n8n
curl http://localhost:3456/health         # Cyrus Agent
curl http://localhost:8787/health         # Cyrus Proxy
docker exec automation-postgres pg_isready # PostgreSQL

# Combined health check script
#!/bin/bash
services=(
  "n8n:5678/healthz"
  "cyrus-agent:3456/health"
  "cyrus-proxy:8787/health"
)

for service in "${services[@]}"; do
  IFS=':' read -r name endpoint <<< "$service"
  if curl -f "http://localhost:${endpoint}" > /dev/null 2>&1; then
    echo "✅ ${name} is healthy"
  else
    echo "❌ ${name} is down"
  fi
done
```

### Logging Configuration

```yaml
# Docker logging configuration
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
    labels: "service"
```

### View Logs

```bash
# Real-time logs
docker compose logs -f

# Service-specific logs
docker compose logs -f n8n
docker compose logs -f cyrus-agent

# Filter by timestamp
docker compose logs --since="2024-08-29T10:00:00"

# Export logs
docker compose logs > automation-logs.txt
```

## 🔄 Webhook Configuration

### Linear Webhook Setup

1. **Go to Linear Settings** → Webhooks
2. **Create new webhook**:
   - URL: `https://your-domain.com/webhook/linear-sync`
   - Or local: `http://localhost:8787/webhook`
3. **Select events**:
   - Issue created
   - Issue updated
   - Issue deleted
   - Comment created
   - State changed

### Webhook Security

```javascript
// Verify webhook signature
const crypto = require('crypto');

function verifyLinearWebhook(payload, signature, secret) {
  const hash = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return hash === signature;
}
```

## 🚀 Advanced Integration Patterns

### Event-Driven Sync

```mermaid
graph LR
    subgraph "Event Sources"
        L1[Linear Webhook]
        L2[File System Watch]
        L3[Scheduled Sync]
    end
    
    subgraph "Processing"
        Q[Event Queue]
        P[Processor]
        C[Conflict Resolution]
    end
    
    subgraph "Targets"
        O[Obsidian Vault]
        LN[Linear]
        DB[(Database)]
    end
    
    L1 --> Q
    L2 --> Q
    L3 --> Q
    Q --> P
    P --> C
    C --> O
    C --> LN
    C --> DB
```

### Conflict Resolution

```javascript
// Conflict resolution strategy
async function resolveConflict(localChange, remoteChange) {
  // Compare timestamps
  if (localChange.timestamp > remoteChange.timestamp) {
    // Local wins - update Linear
    await updateLinear(localChange);
  } else {
    // Remote wins - update Obsidian
    await updateObsidian(remoteChange);
  }
  
  // Log conflict resolution
  await logConflict({
    type: 'timestamp-based',
    winner: localChange.timestamp > remoteChange.timestamp ? 'local' : 'remote',
    localChange,
    remoteChange
  });
}
```

## 🐛 Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| **Webhooks not received** | Network/firewall | Use Cloudflare tunnel or ngrok |
| **Services can't connect** | Docker networking | Ensure all services on same network |
| **Database connection failed** | PostgreSQL not ready | Check health status, wait for ready |
| **MCP server timeout** | Service not running | Restart Docker container |
| **Sync conflicts** | Concurrent updates | Implement retry with backoff |

### Debug Commands

```bash
# Test network connectivity
docker exec automation-n8n ping postgres
docker exec automation-cyrus-agent curl http://n8n:5678/healthz

# Check database
docker exec automation-postgres psql -U n8n -c "SELECT * FROM sync_log ORDER BY created_at DESC LIMIT 5;"

# Test webhook endpoint
curl -X POST http://localhost:8787/webhook \
  -H "Content-Type: application/json" \
  -d '{"test": true}'

# View container logs
docker logs automation-n8n --tail 50
```

## 📚 References

- [n8n Documentation](https://docs.n8n.io)
- [Linear Webhooks](https://developers.linear.app/docs/graphql/webhooks)
- [MCP Protocol](https://modelcontextprotocol.io)
- [Docker Compose](https://docs.docker.com/compose/)

---

*Last Updated: 2024-08-29 | Automation Stack v1.0.0*