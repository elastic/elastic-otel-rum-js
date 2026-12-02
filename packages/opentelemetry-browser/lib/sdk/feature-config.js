/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Resolves SDK config for a feature by {@link import('./feature.js').SdkFeature} `name`.
 * @param {string} name
 * @param {{ session?: import('../session/config.js').SessionConfig | null }} config
 * @returns {unknown}
 */
export function resolveFeatureConfig(name, config) {
    if (name === 'sessions') {
        return config.session;
    }
    return undefined;
}
