/**
 * Content Hash Utility - Generates content hashes for sync loop prevention
 *
 * Uses simple but fast hashing to detect actual content changes vs
 * metadata-only updates (like timestamps).
 */

/**
 * Generate a simple hash from string content
 *
 * Uses a fast non-cryptographic hash (djb2) for change detection.
 * This is not for security - just for detecting content changes.
 *
 * @param content - Content to hash
 * @returns Hash string
 */
export function hashContent(content: string) {
  let hash = 5381;
  for (let i = 0; i < content.length; i++) {
    hash = (hash * 33) ^ content.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Extract frontmatter from markdown content
 *
 * @param content - Markdown content
 * @returns Frontmatter section or empty string
 */
export function extractFrontmatter(content: string) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  return match && match[1] ? match[1] : "";
}

/**
 * Extract body content (without frontmatter)
 *
 * @param content - Markdown content
 * @returns Body content without frontmatter
 */
export function extractBody(content: string) {
  return content.replace(/^---\n[\s\S]*?\n---\n/, "");
}

/**
 * Hash frontmatter excluding timestamp fields
 *
 * Removes auto-updated fields like last_sync before hashing
 * to prevent false positives.
 *
 * @param frontmatter - Frontmatter YAML content
 * @returns Hash of stable frontmatter fields
 */
export function hashFrontmatter(frontmatter: string) {
  // Remove auto-updated fields that shouldn't trigger sync
  const stableFrontmatter = frontmatter
    .split("\n")
    .filter((line) => {
      // Exclude timestamp fields
      return (
        !line.startsWith("last_sync:") &&
        !line.startsWith("updated_at:") &&
        !line.startsWith("created:")
      );
    })
    .join("\n");

  return hashContent(stableFrontmatter);
}

/**
 * Content hash result with separate hashes for frontmatter and body
 */
export interface ContentHash {
  /** Hash of frontmatter (excluding auto-updated fields) */
  frontmatter: string;
  /** Hash of body content */
  body: string;
  /** Combined hash */
  combined: string;
}

/**
 * Generate comprehensive content hash
 *
 * Creates separate hashes for frontmatter and body to allow
 * fine-grained change detection.
 *
 * @param content - Full markdown content
 * @returns Content hash with frontmatter and body hashes
 */
export function generateContentHash(content: string) {
  const frontmatter = extractFrontmatter(content);
  const body = extractBody(content);

  const frontmatterHash = hashFrontmatter(frontmatter);
  const bodyHash = hashContent(body);
  const combined = hashContent(frontmatterHash + bodyHash);

  return {
    frontmatter: frontmatterHash,
    body: bodyHash,
    combined,
  };
}

/**
 * Check if content has meaningfully changed
 *
 * Compares hashes to determine if content changed in a way
 * that should trigger sync.
 *
 * @param oldHash - Previous content hash
 * @param newHash - Current content hash
 * @returns True if content changed meaningfully
 */
export function hasContentChanged(
  oldHash: ContentHash | null,
  newHash: ContentHash,
) {
  if (!oldHash) {
    return true; // First time seeing this file
  }

  // Content changed if either frontmatter or body changed
  return (
    oldHash.frontmatter !== newHash.frontmatter || oldHash.body !== newHash.body
  );
}

/**
 * Content Hash Cache
 *
 * Maintains in-memory cache of content hashes for files
 */
export class ContentHashCache {
  private cache = new Map<string, ContentHash>();

  /**
   * Store content hash for a file
   *
   * @param filePath - File path
   * @param hash - Content hash
   */
  set(filePath: string, hash: ContentHash) {
    this.cache.set(filePath, hash);
  }

  /**
   * Get cached content hash
   *
   * @param filePath - File path
   * @returns Cached hash or null
   */
  get(filePath: string) {
    return this.cache.get(filePath) || null;
  }

  /**
   * Remove cached hash
   *
   * @param filePath - File path
   */
  delete(filePath: string) {
    this.cache.delete(filePath);
  }

  /**
   * Clear all cached hashes
   */
  clear() {
    this.cache.clear();
  }

  /**
   * Get cache size
   */
  size() {
    return this.cache.size;
  }

  /**
   * Check if content has changed
   *
   * @param filePath - File path
   * @param content - Current content
   * @returns True if content changed
   */
  hasChanged(filePath: string, content: string) {
    const oldHash = this.get(filePath);
    const newHash = generateContentHash(content);

    // Update cache with new hash
    this.set(filePath, newHash);

    // Check if changed
    return hasContentChanged(oldHash, newHash);
  }
}
