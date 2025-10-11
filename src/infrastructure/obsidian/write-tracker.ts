/**
 * Plugin Write Tracker
 *
 * Tracks file writes made by the plugin to prevent sync loops.
 * When the plugin writes to a file, it should be marked to prevent
 * the change detector from triggering a sync back to Linear.
 */

/**
 * Plugin Write Tracker
 *
 * Tracks recent file writes by the plugin with TTL-based expiration.
 * Prevents circular sync loops where plugin writes trigger change detection.
 */
export class PluginWriteTracker {
  private recentWrites = new Map<string, number>();
  private readonly ttl: number;

  /**
   * Create a new plugin write tracker
   *
   * @param ttl - Time to live for write records in milliseconds (default: 1000ms)
   */
  constructor(ttl = 1000) {
    this.ttl = ttl;
  }

  /**
   * Mark a file as written by the plugin
   *
   * @param filePath - Path to the file that was written
   */
  markWrite(filePath: string) {
    this.recentWrites.set(filePath, Date.now());
    this.cleanup();
  }

  /**
   * Check if a file was recently written by the plugin
   *
   * @param filePath - Path to check
   * @returns True if the file was recently written by the plugin
   */
  wasRecentlyWritten(filePath: string) {
    const writeTime = this.recentWrites.get(filePath);
    if (!writeTime) {
      return false;
    }

    // Check if write is still within TTL
    if (Date.now() - writeTime > this.ttl) {
      this.recentWrites.delete(filePath);
      return false;
    }

    return true;
  }

  /**
   * Consume a write marker (check and remove)
   *
   * This is useful when you want to check if a file was recently written
   * and immediately remove the marker to prevent duplicate checks.
   *
   * @param filePath - Path to check
   * @returns True if the file was recently written by the plugin
   */
  consumeWrite(filePath: string) {
    const wasWritten = this.wasRecentlyWritten(filePath);
    if (wasWritten) {
      this.recentWrites.delete(filePath);
    }
    return wasWritten;
  }

  /**
   * Clear all write markers
   */
  clear() {
    this.recentWrites.clear();
  }

  /**
   * Clean up expired write markers
   */
  private cleanup() {
    const now = Date.now();
    for (const [filePath, writeTime] of this.recentWrites.entries()) {
      if (now - writeTime > this.ttl) {
        this.recentWrites.delete(filePath);
      }
    }
  }

  /**
   * Get the number of tracked writes
   */
  get trackedCount() {
    this.cleanup();
    return this.recentWrites.size;
  }
}
