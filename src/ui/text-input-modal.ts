import type { App } from "obsidian";
import { Modal, Setting } from "obsidian";

/**
 * Text input modal for collecting user input.
 * Provides an Obsidian-styled alternative to native prompt() dialog
 * with proper keyboard navigation and accessibility support.
 *
 * @example
 * ```typescript
 * const modal = new TextInputModal(
 *     app,
 *     'Enter Name',
 *     'Please enter your name:',
 *     (value) => console.log('Submitted:', value),
 *     () => console.log('Cancelled'),
 *     'John Doe',
 *     'Your name'
 * );
 * modal.open();
 * ```
 */
export class TextInputModal extends Modal {
  private title: string;
  private message: string;
  private placeholder: string;
  private defaultValue: string;
  private onSubmit: (value: string) => void;
  private onCancel: (() => void) | undefined;
  private inputEl?: HTMLInputElement;
  private keydownHandler?: (e: KeyboardEvent) => void;

  constructor(
    app: App,
    title: string,
    message: string,
    onSubmit: (value: string) => void,
    onCancel?: () => void,
    placeholder = "",
    defaultValue = "",
  ) {
    super(app);
    this.title = title;
    this.message = message;
    this.placeholder = placeholder;
    this.defaultValue = defaultValue;
    this.onSubmit = onSubmit;
    this.onCancel = onCancel;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();

    // Title
    contentEl.createEl("h2", { text: this.title });

    // Message
    if (this.message) {
      contentEl.createEl("p", {
        text: this.message,
        cls: "linear-sync-input-message",
      });
    }

    // Input field using Obsidian's Setting API
    new Setting(contentEl).setName("Input").addText((text) => {
      this.inputEl = text.inputEl;
      text
        .setPlaceholder(this.placeholder)
        .setValue(this.defaultValue)
        .onChange(() => {
          // No-op, we'll get value on submit
        });

      // Focus after render
      setTimeout(() => {
        text.inputEl.focus();
        text.inputEl.select();
      }, 10);
    });

    // Buttons container
    const buttonContainer = contentEl.createEl("div", {
      cls: "linear-sync-modal-buttons",
    });

    // Cancel button
    const cancelBtn = buttonContainer.createEl("button", {
      text: "Cancel",
      cls: "linear-sync-cancel-btn",
    });
    cancelBtn.setAttribute("aria-label", "Cancel and close dialog");
    cancelBtn.addEventListener("click", () => {
      if (this.onCancel) {
        this.onCancel();
      }
      this.close();
    });

    // Submit button
    const submitBtn = buttonContainer.createEl("button", {
      text: "Submit",
      cls: "mod-cta linear-sync-submit-btn",
    });
    submitBtn.setAttribute("aria-label", "Submit input");
    submitBtn.addEventListener("click", () => {
      this.submit();
    });

    // Handle Enter key
    if (this.inputEl) {
      this.keydownHandler = (e: KeyboardEvent) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.submit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          if (this.onCancel) {
            this.onCancel();
          }
          this.close();
        }
      };
      this.inputEl.addEventListener("keydown", this.keydownHandler);
    }
  }

  private submit() {
    if (this.inputEl) {
      const value = this.inputEl.value.trim();
      if (value) {
        this.onSubmit(value);
        this.close();
      }
    }
  }

  onClose() {
    const { contentEl } = this;
    // Clean up event listener
    if (this.inputEl && this.keydownHandler) {
      this.inputEl.removeEventListener("keydown", this.keydownHandler);
    }
    contentEl.empty();
  }
}
