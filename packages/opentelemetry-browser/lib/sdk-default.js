/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {actionFeature} from './action/feature.js';
import {browserDimensionsFeature} from './browser-dimensions/feature.js';
import {clickLabelFeature} from './click-label/feature.js';
import {frustrationFeature} from './frustration/feature.js';
import {pageRouteFeature} from './page-route/feature.js';
import {sessionFeature} from './session/feature.js';
import {userIdentityFeature} from './user-identity/feature.js';
import {createBrowserSdk} from './sdk/sdk-factory.js';

/**
 * The default SDK function includes all features but replay
 * TODO: fix types so replay configuration does not appear when consumers
 * import this function
 */
export const startBrowserSdk = createBrowserSdk([
    userIdentityFeature,
    pageRouteFeature,
    browserDimensionsFeature,
    actionFeature,
    clickLabelFeature,
    frustrationFeature,
    sessionFeature,
]);
