/**
 * Linear Client Adapter - Standard TypeScript wrapper for Linear SDK
 *
 * Provides a clean interface for Linear API operations without Effect-TS dependencies.
 * Uses standard async/await with simple caching for better performance.
 */

import { LinearClient as SDK } from "@linear/sdk";
import type { Issue } from "@linear/sdk";

/**
 * Cache entry with data and expiration timestamp
 */
interface CacheEntry<T> {
  data: T;
  expires: number;
}

/**
 * Retry configuration
 */
interface RetryConfig {
  /** Maximum number of retry attempts */
  maxRetries: number;
  /** Initial delay in milliseconds */
  initialDelay: number;
  /** Maximum delay in milliseconds */
  maxDelay: number;
  /** Backoff multiplier */
  backoffMultiplier: number;
}

/**
 * Linear Client Adapter
 *
 * Wraps Linear SDK with a clean, testable interface.
 * All methods use standard async/await with 5-minute response caching.
 * Implements exponential backoff retry logic for resilience.
 */
export class LinearClient {
  private sdk: SDK;
  private cache = new Map<string, CacheEntry<unknown>>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes in milliseconds

  /** Retry configuration */
  private readonly retryConfig: RetryConfig = {
    maxRetries: 3,
    initialDelay: 1000, // 1 second
    maxDelay: 30000, // 30 seconds
    backoffMultiplier: 2,
  };

  constructor(apiKey: string) {
    this.sdk = new SDK({ apiKey });
  }

  /**
   * Fetch all non-canceled/duplicate issues with pagination support
   *
   * @returns Array of Linear SDK issues
   * @throws Error if API request fails
   */
  async fetchAllIssues() {
    return this.getCached("all-issues", async () => {
      const allIssues: Issue[] = [];
      let hasNextPage = true;
      let cursor: string | undefined = undefined;

      while (hasNextPage) {
        const issues = await this.sdk.issues({
          filter: {
            state: {
              type: {
                nin: ["canceled", "duplicate"],
              },
            },
          },
          first: 100, // Page size
          ...(cursor ? { after: cursor } : {}),
        });

        allIssues.push(...issues.nodes);
        hasNextPage = issues.pageInfo.hasNextPage;
        cursor = issues.pageInfo.endCursor ?? undefined;
      }

      return allIssues;
    });
  }

  /**
   * Fetch issues updated since a specific timestamp with pagination support
   *
   * @param teamId - Team ID
   * @param since - ISO timestamp to fetch changes from
   * @returns Array of changed Linear issues
   * @throws Error if API request fails
   */
  async fetchChangedIssues(teamId: string, since: string) {
    const cacheKey = `changed-${teamId}-${since}`;

    return this.getCached(cacheKey, async () => {
      const team = await this.sdk.team(teamId);
      const allIssues: Issue[] = [];
      let hasNextPage = true;
      let cursor: string | undefined = undefined;

      while (hasNextPage) {
        const issues = await team.issues({
          filter: {
            updatedAt: { gte: since },
            state: {
              type: {
                nin: ["canceled", "duplicate"],
              },
            },
          },
          first: 100, // Page size
          ...(cursor ? { after: cursor } : {}),
        });

        allIssues.push(...issues.nodes);
        hasNextPage = issues.pageInfo.hasNextPage;
        cursor = issues.pageInfo.endCursor ?? undefined;
      }

      return allIssues;
    });
  }

  /**
   * Fetch issues for a specific team with pagination support
   *
   * @param teamId - Team ID
   * @returns Array of team issues
   * @throws Error if API request fails
   */
  async fetchTeamIssues(teamId: string) {
    return this.getCached(`team-issues-${teamId}`, async () => {
      const team = await this.sdk.team(teamId);
      const allIssues: Issue[] = [];
      let hasNextPage = true;
      let cursor: string | undefined = undefined;

      while (hasNextPage) {
        const issues = await team.issues({
          filter: {
            state: {
              type: {
                nin: ["canceled", "duplicate"],
              },
            },
          },
          first: 100, // Page size
          ...(cursor ? { after: cursor } : {}),
        });

        allIssues.push(...issues.nodes);
        hasNextPage = issues.pageInfo.hasNextPage;
        cursor = issues.pageInfo.endCursor ?? undefined;
      }

      return allIssues;
    });
  }

  /**
   * Fetch single issue by ID
   *
   * @param issueId - Issue ID
   * @returns Issue object or null if not found
   * @throws Error if API request fails
   */
  async fetchIssue(issueId: string) {
    return this.getCached(`issue-${issueId}`, async () => {
      try {
        const issue = await this.sdk.issue(issueId);
        return issue;
      } catch (error) {
        // Issue not found or access denied
        console.warn(
          `[Linear Client] Could not fetch issue ${issueId}:`,
          error,
        );
        return null;
      }
    });
  }

  /**
   * Fetch all workflow states
   *
   * @returns Array of workflow states
   * @throws Error if API request fails
   */
  async fetchWorkflowStates() {
    return this.getCached("workflow-states", async () => {
      const states = await this.sdk.workflowStates();
      return states.nodes;
    });
  }

  /**
   * Fetch all teams
   *
   * @returns Array of teams
   * @throws Error if API request fails
   */
  async fetchTeams() {
    return this.getCached("teams", async () => {
      const teams = await this.sdk.teams();
      return teams.nodes;
    });
  }

  /**
   * Fetch team configuration including states
   *
   * @param teamId - Team ID
   * @returns Team configuration
   * @throws Error if API request fails
   */
  async fetchTeamConfig(teamId: string) {
    return this.getCached(`team-config-${teamId}`, async () => {
      const team = await this.sdk.team(teamId);
      return team;
    });
  }

  /**
   * Update issue state
   *
   * @param issueId - Issue ID
   * @param stateId - State ID
   * @returns Updated issue with state
   * @throws Error if update fails
   */
  async updateIssueState(issueId: string, stateId: string) {
    return this.withRetry(async () => {
      const result = await this.sdk.updateIssue(issueId, { stateId });

      if (!result.success) {
        throw new Error("Failed to update issue state in Linear");
      }

      if (!result.issue) {
        throw new Error("No issue returned after update");
      }

      const issue = await result.issue;
      if (!issue) {
        throw new Error("No issue returned after update");
      }

      if (!issue.state) {
        throw new Error("No state found for updated issue");
      }

      const state = await issue.state;
      if (!state) {
        throw new Error("No state found for updated issue");
      }

      // Invalidate issue-related caches
      this.invalidateIssueCache(issueId);

      return {
        id: issue.id,
        state: {
          name: state.name,
        },
      };
    }, `updateIssueState(${issueId})`);
  }

  /**
   * Update issue priority
   *
   * @param issueId - Issue ID
   * @param priority - Priority (0-4)
   * @returns Success status
   * @throws Error if update fails
   */
  async updateIssuePriority(issueId: string, priority: number) {
    return this.withRetry(async () => {
      const result = await this.sdk.updateIssue(issueId, { priority });

      if (!result.success) {
        throw new Error("Failed to update issue priority in Linear");
      }

      // Invalidate issue-related caches
      this.invalidateIssueCache(issueId);
    }, `updateIssuePriority(${issueId})`);
  }

  /**
   * Update issue estimate
   *
   * @param issueId - Issue ID
   * @param estimate - Estimate points
   * @returns Success status
   * @throws Error if update fails
   */
  async updateIssueEstimate(issueId: string, estimate: number) {
    return this.withRetry(async () => {
      const result = await this.sdk.updateIssue(issueId, { estimate });

      if (!result.success) {
        throw new Error("Failed to update issue estimate in Linear");
      }

      // Invalidate issue-related caches
      this.invalidateIssueCache(issueId);
    }, `updateIssueEstimate(${issueId})`);
  }

  /**
   * Update issue due date
   *
   * @param issueId - Issue ID
   * @param dueDate - Due date (ISO string or null to clear)
   * @returns Success status
   * @throws Error if update fails
   */
  async updateIssueDueDate(issueId: string, dueDate: string | null) {
    return this.withRetry(async () => {
      const result = await this.sdk.updateIssue(issueId, {
        dueDate: dueDate ?? undefined,
      });

      if (!result.success) {
        throw new Error("Failed to update issue due date in Linear");
      }

      // Invalidate issue-related caches
      this.invalidateIssueCache(issueId);
    }, `updateIssueDueDate(${issueId})`);
  }

  /**
   * Update issue assignee by user ID
   *
   * @param issueId - Issue ID
   * @param assigneeId - User ID to assign (null to unassign)
   * @returns Success status
   * @throws Error if update fails
   */
  async updateIssueAssignee(issueId: string, assigneeId: string | null) {
    return this.withRetry(async () => {
      const updateInput = assigneeId === null ? {} : { assigneeId };
      const result = await this.sdk.updateIssue(issueId, updateInput);

      if (!result.success) {
        throw new Error("Failed to update issue assignee in Linear");
      }

      // Invalidate issue-related caches
      this.invalidateIssueCache(issueId);
    }, `updateIssueAssignee(${issueId})`);
  }

  /**
   * Fetch user by name (for assignee lookups)
   *
   * @param name - User display name
   * @returns User ID or null if not found
   */
  async findUserByName(name: string) {
    return this.getCached(`user-${name}`, async () => {
      const users = await this.sdk.users();

      for (const user of users.nodes) {
        if (user.name === name || user.displayName === name) {
          return user.id;
        }
      }

      return null;
    });
  }

  /**
   * Fetch state by name for a team (for state lookups)
   *
   * @param teamId - Team ID
   * @param stateName - State name
   * @returns State ID or null if not found
   */
  async findStateByName(teamId: string, stateName: string) {
    return this.getCached(`state-${teamId}-${stateName}`, async () => {
      const team = await this.sdk.team(teamId);
      const states = await team.states();

      for (const state of states.nodes) {
        if (state.name === stateName) {
          return state.id;
        }
      }

      return null;
    });
  }

  /**
   * Find issue by identifier (e.g., "ENG-123")
   *
   * @param identifier - Issue identifier
   * @returns Issue object or null if not found
   */
  async findIssueByIdentifier(identifier: string) {
    return this.getCached(`issue-${identifier}`, async () => {
      // Extract number from identifier (e.g., "ENG-123" → 123)
      const parts = identifier.split("-");
      const numberPart = parts[1];
      if (!numberPart) {
        return null;
      }

      const issueNumber = parseInt(numberPart, 10);
      if (isNaN(issueNumber)) {
        return null;
      }

      const issues = await this.sdk.issues({
        filter: {
          number: {
            eq: issueNumber,
          },
        },
      });

      // Find exact match by full identifier
      for (const issue of issues.nodes) {
        if (issue.identifier === identifier) {
          return issue;
        }
      }

      return null;
    });
  }

  /**
   * Clear all cache entries
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * Invalidate cache entries for a specific issue
   *
   * Removes all cache entries related to the issue:
   * - All issues list
   * - Team issues list
   * - Changed issues for the team
   * - Specific issue caches
   *
   * @param issueId - Issue ID
   * @param teamId - Team ID (optional, if known)
   */
  private invalidateIssueCache(issueId: string, teamId?: string) {
    // Invalidate all-issues cache
    this.cache.delete("all-issues");

    // Invalidate team issues cache if team ID is known
    if (teamId) {
      this.cache.delete(`team-issues-${teamId}`);

      // Invalidate all changed-issues caches for this team
      // These have timestamps in the key, so we need to iterate
      for (const key of this.cache.keys()) {
        if (key.startsWith(`changed-${teamId}-`)) {
          this.cache.delete(key);
        }
      }
    } else {
      // If team ID unknown, invalidate all team issues caches
      for (const key of this.cache.keys()) {
        if (key.startsWith("team-issues-") || key.startsWith("changed-")) {
          this.cache.delete(key);
        }
      }
    }

    // Invalidate specific issue cache by ID
    this.cache.delete(`issue-${issueId}`);

    // Note: We can't invalidate by identifier without knowing it
    // This is acceptable since issue-by-identifier is less commonly cached
  }

  /**
   * Invalidate cache entries for a specific team
   *
   * Removes team-specific caches while preserving workflow states
   * and team config (which change infrequently).
   *
   * @param teamId - Team ID
   */
  private invalidateTeamCache(teamId: string) {
    // Invalidate team issues
    this.cache.delete(`team-issues-${teamId}`);

    // Invalidate all changed-issues caches for this team
    for (const key of this.cache.keys()) {
      if (key.startsWith(`changed-${teamId}-`)) {
        this.cache.delete(key);
      }
    }

    // Invalidate all-issues cache (since it includes team issues)
    this.cache.delete("all-issues");

    // Note: We preserve workflow-states and team-config
    // as they change infrequently
  }

  /**
   * Invalidate cache entries related to a user
   *
   * @param userName - User name
   */
  private invalidateUserCache(userName?: string) {
    if (userName) {
      this.cache.delete(`user-${userName}`);
    }
  }

  /**
   * Execute operation with exponential backoff retry logic
   *
   * Retries on:
   * - Rate limit errors (429)
   * - Network errors
   * - Timeout errors
   *
   * @private
   * @param operation - Async operation to execute
   * @param operationName - Name for logging purposes
   * @returns Operation result
   * @throws Error after all retries exhausted
   */
  private async withRetry<T>(
    operation: () => Promise<T>,
    operationName: string = "API call",
  ) {
    let lastError: Error | null = null;
    let delay = this.retryConfig.initialDelay;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = new Error(String(error));

        // Check if error is retryable
        const isRetryable = this.isRetryableError(error);

        // Don't retry on last attempt or non-retryable errors
        if (attempt === this.retryConfig.maxRetries || !isRetryable) {
          console.error(
            `[Linear Client] ${operationName} failed after ${
              attempt + 1
            } attempt(s):`,
            lastError,
          );
          throw lastError;
        }

        // Log retry attempt
        console.warn(
          `[Linear Client] ${operationName} failed (attempt ${attempt + 1}/${
            this.retryConfig.maxRetries + 1
          }), retrying in ${delay}ms:`,
          lastError.message,
        );

        // Wait before retry
        await this.sleep(delay);

        // Exponential backoff
        delay = Math.min(
          delay * this.retryConfig.backoffMultiplier,
          this.retryConfig.maxDelay,
        );
      }
    }

    // Should never reach here, but TypeScript needs this
    throw lastError || new Error(`${operationName} failed after all retries`);
  }

  /**
   * Check if error is retryable
   *
   * @private
   * @param error - Error to check
   * @returns True if error should trigger retry
   */
  private isRetryableError(error: unknown) {
    const message = String(error).toLowerCase();

    // Rate limit errors
    if (message.includes("rate limit") || message.includes("429")) {
      return true;
    }

    // Network errors
    if (
      message.includes("network") ||
      message.includes("econnreset") ||
      message.includes("enotfound") ||
      message.includes("etimedout") ||
      message.includes("fetch failed")
    ) {
      return true;
    }

    // Timeout errors
    if (message.includes("timeout")) {
      return true;
    }

    // Temporary server errors (5xx)
    if (
      message.includes("500") ||
      message.includes("502") ||
      message.includes("503") ||
      message.includes("504")
    ) {
      return true;
    }

    return false;
  }

  /**
   * Sleep for specified milliseconds
   *
   * @private
   * @param ms - Milliseconds to sleep
   */
  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get cached value or fetch fresh data
   *
   * @private
   * @param key - Cache key
   * @param fetcher - Function to fetch fresh data
   * @returns Cached or fresh data
   */
  private async getCached<T>(key: string, fetcher: () => Promise<T>) {
    const cached = this.cache.get(key);
    const now = Date.now();

    if (cached && cached.expires > now) {
      // Type assertion is documented as safe because we only store
      // values of type T for each specific key
      return cached.data as T;
    }

    const data = await this.withRetry(fetcher, `getCached(${key})`);
    this.cache.set(key, {
      data,
      expires: now + this.CACHE_TTL,
    });

    return data;
  }
}
