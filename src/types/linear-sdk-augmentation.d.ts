/**
 * Linear SDK Type Augmentation
 *
 * The @linear/sdk has a few fields typed as `any` (like dueDate).
 * This minimal augmentation provides proper types for those specific fields.
 */

declare module "@linear/sdk" {
  interface Issue {
    // Override any-typed fields with proper types
    dueDate?: Date | string | null;
  }
}

export {};
