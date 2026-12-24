/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {actionFeature} from './action/feature.js';
import {pageRouteFeature} from './page-route/feature.js';
import {sessionFeature} from './session/feature.js';
import {userIdentityFeature} from './user-identity/feature.js';
import {createBrowserSdk} from './sdk/sdk-factory.js';

/**
 * Default GA feature set (no dimensions, frustration, or replay).
 * @type {(cfg?: import('./sdk/sdk-factory.js').BrowserSdkConfiguration) => import('./sdk/sdk-factory.js').BrowserSdk}
 */
export const startBrowserSdk = createBrowserSdk([
    userIdentityFeature,
    pageRouteFeature,
    actionFeature,
    sessionFeature,
]);
