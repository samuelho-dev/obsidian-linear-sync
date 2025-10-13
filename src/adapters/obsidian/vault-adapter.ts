/**
 * Vault Adapter - Standard TypeScript wrapper for Obsidian Vault operations
 *
 * Provides a clean interface for file operations without Effect-TS dependencies.
 * Uses standard async/await for better debugging and simpler code.
 */

import type { App } from "obsidian";
import { TFile, TFolder } from "obsidian";

/**
 * Vault Adapter
 *
 * Wraps Obsidian's vault API with a clean, testable interface.
 * All methods use standard async/await instead of Effect.
 */
export class VaultAdapter {
  constructor(private app: App) {}

  /**
   * Read file contents
   *
   * @param path - File path relative to vault root
   * @returns File content as string
   * @throws Error if file doesn't exist or can't be read
   */
  async read(path: string) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file || !(file instanceof TFile)) {
      throw new Error(`File not found: ${path}`);
    }
    return await this.app.vault.read(file);
  }

  /**
   * Write content to file
   *
   * Creates file if it doesn't exist, modifies if it does.
   *
   * @param path - File path relative to vault root
   * @param content - Content to write
   */
  async write(path: string, content: string) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file && file instanceof TFile) {
      await this.app.vault.modify(file, content);
    } else {
      await this.app.vault.create(path, content);
    }
  }

  /**
   * Create folder
   *
   * Creates folder and all parent folders if they don't exist.
   * No-op if folder already exists.
   *
   * @param path - Folder path relative to vault root
   */
  async createFolder(path: string) {
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (!existing) {
      await this.app.vault.createFolder(path);
    }
  }

  /**
   * Delete file
   *
   * Moves file to trash (respects user's system trash settings).
   * Falls back to permanent deletion if trash fails.
   *
   * @param path - File path relative to vault root
   */
  async delete(path: string) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file && file instanceof TFile) {
      try {
        await this.app.fileManager.trashFile(file);
      } catch (error) {
        console.error('[Linear Sync] Failed to trash file, using permanent delete:', error);
        await this.app.vault.delete(file);
      }
    }
  }

  /**
   * Move file
   *
   * @param oldPath - Current file path
   * @param newPath - New file path
   */
  async move(oldPath: string, newPath: string) {
    const file = this.app.vault.getAbstractFileByPath(oldPath);
    if (file && file instanceof TFile) {
      await this.app.vault.rename(file, newPath);
    }
  }

  /**
   * Check if file exists
   *
   * @param path - File path to check
   * @returns True if file exists
   */
  exists(path: string) {
    const file = this.app.vault.getAbstractFileByPath(path);
    return file !== null && file instanceof TFile;
  }

  /**
   * Check if folder exists
   *
   * @param path - Folder path to check
   * @returns True if folder exists
   */
  folderExists(path: string) {
    const folder = this.app.vault.getAbstractFileByPath(path);
    return folder !== null && folder instanceof TFolder;
  }

  /**
   * Move folder to new location
   *
   * @param oldPath - Current folder path
   * @param newPath - New folder path
   */
  async moveFolder(oldPath: string, newPath: string) {
    const folder = this.app.vault.getAbstractFileByPath(oldPath);
    if (folder && folder instanceof TFolder) {
      await this.app.vault.rename(folder, newPath);
    }
  }

  /**
   * Delete folder and all its contents
   *
   * Moves folder to trash (respects user's system trash settings).
   * Falls back to permanent deletion if trash fails.
   *
   * @param path - Folder path to delete
   */
  async deleteFolder(path: string) {
    const folder = this.app.vault.getAbstractFileByPath(path);
    if (folder && folder instanceof TFolder) {
      try {
        await this.app.fileManager.trashFile(folder);
      } catch (error) {
        console.error('[Linear Sync] Failed to trash folder, using permanent delete:', error);
        await this.app.vault.delete(folder, true);
      }
    }
  }

  /**
   * Get folders in a folder
   *
   * @param folderPath - Folder path
   * @returns Array of folders (not recursive)
   */
  getFoldersInFolder(folderPath: string) {
    const folder = this.app.vault.getAbstractFileByPath(folderPath);
    if (!folder || !(folder instanceof TFolder)) {
      return [];
    }

    return folder.children.filter(
      (child): child is TFolder => child instanceof TFolder,
    );
  }

  /**
   * Get all markdown files in vault
   *
   * @returns Array of TFile objects for all markdown files
   */
  getMarkdownFiles() {
    return this.app.vault.getMarkdownFiles();
  }

  /**
   * Get all files in a folder
   *
   * @param folderPath - Folder path
   * @returns Array of files in folder (not recursive)
   */
  getFilesInFolder(folderPath: string) {
    const folder = this.app.vault.getAbstractFileByPath(folderPath);
    if (!folder || !(folder instanceof TFolder)) {
      return [];
    }

    return folder.children.filter(
      (child): child is TFile => child instanceof TFile,
    );
  }

  /**
   * List all folders in vault
   *
   * @returns Array of folder paths
   */
  getAllFolders() {
    const folders: string[] = [];
    const walk = (folder: TFolder) => {
      folders.push(folder.path);
      folder.children
        .filter((child): child is TFolder => child instanceof TFolder)
        .forEach(walk);
    };

    const root = this.app.vault.getRoot();
    walk(root);

    return folders;
  }

  /**
   * Update frontmatter metadata in a file
   *
   * @param path - File path
   * @param metadata - Metadata object to merge with existing frontmatter
   */
  async updateFrontmatter(path: string, metadata: Record<string, unknown>) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file || !(file instanceof TFile)) {
      throw new Error(`File not found: ${path}`);
    }

    // Use Obsidian's metadata cache and file manager to update frontmatter
    await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
      Object.assign(frontmatter, metadata);
    });
  }
}
