/**
 * Linear Formatters Utility
 *
 * Centralized formatting and mapping utilities for Linear data.
 * Provides consistent formatting across the plugin for dates, priorities, and other Linear fields.
 */

/**
 * Format date to ISO date string (YYYY-MM-DD)
 *
 * Safely handles dates from the Linear SDK which may be typed as `any`.
 * Validates the input at runtime and only processes valid date types.
 *
 * @param date - Date to format (Date object, ISO string, or null/undefined)
 * @returns Formatted date string (YYYY-MM-DD) or empty string if date is null/undefined
 *
 * @example
 * ```typescript
 * formatDate(new Date('2024-03-15')) // '2024-03-15'
 * formatDate('2024-03-15T10:30:00Z') // '2024-03-15'
 * formatDate(null) // ''
 * formatDate(undefined) // ''
 * ```
 */
export function formatDate(date: unknown) {
  if (!date) return "";
  if (typeof date === "string" || date instanceof Date) {
    return new Date(date).toISOString().split("T")[0] ?? "";
  }
  return "";
}

/**
 * Priority level mapping
 *
 * Maps Linear priority numbers to human-readable names.
 * Uses const assertion for better type inference.
 */
export const PRIORITY_MAP = {
  0: "No Priority",
  1: "Urgent",
  2: "High",
  3: "Medium",
  4: "Low",
} as const;

/**
 * Priority icon mapping
 *
 * Maps Linear priority numbers to emoji icons for visual representation.
 * Uses const assertion for better type inference.
 */
export const PRIORITY_ICONS = {
  0: "⚪", // No priority
  1: "🔴", // Urgent
  2: "🟠", // High
  3: "🟡", // Medium
  4: "🟢", // Low
} as const;

/**
 * Valid priority levels (0-4)
 */
export type PriorityLevel = keyof typeof PRIORITY_MAP;

/**
 * Priority names derived from PRIORITY_MAP
 */
export type PriorityName = (typeof PRIORITY_MAP)[PriorityLevel];

/**
 * Priority icons derived from PRIORITY_ICONS
 */
export type PriorityIcon = (typeof PRIORITY_ICONS)[PriorityLevel];

/**
 * Get human-readable priority name from priority number
 *
 * @param priority - Priority number (0-4)
 * @returns Priority name or 'No Priority' if invalid
 *
 * @example
 * ```typescript
 * getPriorityName(0) // 'No Priority'
 * getPriorityName(1) // 'Urgent'
 * getPriorityName(999) // 'No Priority' (fallback)
 * ```
 */
export function getPriorityName(priority: number) {
  if (priority in PRIORITY_MAP) {
    return PRIORITY_MAP[priority as PriorityLevel];
  }
  return "No Priority";
}

/**
 * Get priority icon from priority number
 *
 * @param priority - Priority number (0-4)
 * @returns Priority emoji icon or white circle if invalid
 *
 * @example
 * ```typescript
 * getPriorityIcon(0) // '⚪'
 * getPriorityIcon(1) // '🔴'
 * getPriorityIcon(999) // '⚪' (fallback)
 * ```
 */
export function getPriorityIcon(priority: number) {
  if (priority in PRIORITY_ICONS) {
    return PRIORITY_ICONS[priority as PriorityLevel];
  }
  return "⚪";
}
