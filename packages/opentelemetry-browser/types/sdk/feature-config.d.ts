/**
 * Resolves SDK config for a feature by {@link import('./feature.js').SdkFeature} `name`.
 * @param {string} name
 * @param {{ session?: import('../session/config.js').SessionConfig | null }} config
 * @returns {unknown}
 */
export function resolveFeatureConfig(name: string, config: {
    session?: import("../session/config.js").SessionConfig | null;
}): unknown;
