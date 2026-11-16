/**
 * Validation Schemas Baseline
 *
 * Provides schema structures and pure validation functions.
 * Full Zod / Yup schemas can be integrated when stage-specific validation is enabled.
 */

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: Record<string, string>;
}

export function validateEventCode(code: string): ValidationResult<string> {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) {
    return { success: false, errors: { code: 'Event code cannot be empty.' } };
  }
  if (trimmed.length < 3 || trimmed.length > 12) {
    return { success: false, errors: { code: 'Event code must be between 3 and 12 characters.' } };
  }
  return { success: true, data: trimmed };
}
