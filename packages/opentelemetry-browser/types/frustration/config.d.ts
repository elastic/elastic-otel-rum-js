/**
 * @typedef {Object} FrustrationConfig
 * @property {string[]} [ignoreSelectors] Clicks on elements matching these
 *  CSS selectors, or inside them, are not reported.
 */
/**
 * @typedef {Object} NormalizedFrustrationConfig
 * @property {boolean} enabled
 * @property {string[]} [ignoreSelectors]
 */
/**
 * @param {unknown} config
 * @returns {NormalizedFrustrationConfig}
 */
export function normalizeFrustrationConfig(config: unknown): NormalizedFrustrationConfig;
/**
 * @param {boolean | FrustrationConfig | undefined} config
 * @returns {FrustrationConfig | undefined} undefined when disabled
 */
export function resolveFrustrationConfig(config: boolean | FrustrationConfig | undefined): FrustrationConfig | undefined;
export type FrustrationConfig = {
    /**
     * Clicks on elements matching these
     * CSS selectors, or inside them, are not reported.
     */
    ignoreSelectors?: string[] | undefined;
};
export type NormalizedFrustrationConfig = {
    enabled: boolean;
    ignoreSelectors?: string[] | undefined;
};
