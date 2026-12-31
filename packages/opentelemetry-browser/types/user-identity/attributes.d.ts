/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isNonEmptyString(value: unknown): value is string;
/**
 * Same rule as the fixed fields for strings: empty ones are dropped.
 * @param {unknown} value
 * @returns {value is string | number | boolean}
 */
export function isAttributeValue(value: unknown): value is string | number | boolean;
/** @param {string} value */
export function truncate(value: string): string;
/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
export function isPlainRecord(value: unknown): value is Record<string, unknown>;
/**
 * Validates application provided custom attributes and prefixes their keys.
 * Invalid entries and entries beyond {@link MAX_USER_ATTRIBUTES} are skipped
 * and their keys are added to `ignored`, never their values, which may be
 * personal data.
 * @param {Record<string, unknown>} custom
 * @param {string} prefix OTLP key prefix added to every accepted key
 * @param {string[]} ignored receives `${ignoredLabel}${key}` of skipped entries
 * @param {string} ignoredLabel
 * @returns {import('@opentelemetry/api').Attributes}
 */
export function prefixCustomAttributes(custom: Record<string, unknown>, prefix: string, ignored: string[], ignoredLabel: string): import("@opentelemetry/api").Attributes;
/** Custom attributes beyond this count are ignored */
export const MAX_USER_ATTRIBUTES: 20;
/** Longer string values are truncated, `user.id` excepted */
export const MAX_USER_VALUE_LENGTH: 256;
