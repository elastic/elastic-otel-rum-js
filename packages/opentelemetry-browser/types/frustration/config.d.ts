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
export function normalizeFrustrationConfig(config: unknown): NormalizedFrustrationConfig;
export function resolveFrustrationConfig(config: boolean | FrustrationConfig | undefined): FrustrationConfig | undefined;