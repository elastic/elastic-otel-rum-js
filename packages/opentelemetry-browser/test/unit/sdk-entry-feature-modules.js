/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {actionFeature} from '../../lib/action/feature.js';
import {browserDimensionsFeature} from '../../lib/browser-dimensions/feature.js';
import {frustrationFeature} from '../../lib/frustration/feature.js';
import {pageRouteFeature} from '../../lib/page-route/feature.js';
import {replayFeature} from '../../lib/replay/feature.js';
import {sessionFeature} from '../../lib/session/feature.js';
import {userIdentityFeature} from '../../lib/user-identity/feature.js';

/** Keep in sync with {@link ../../lib/sdk-default.js}. */
export const defaultEntryFeatureModules = [
    userIdentityFeature,
    pageRouteFeature,
    browserDimensionsFeature,
    actionFeature,
    frustrationFeature,
    sessionFeature,
];

/** Keep in sync with {@link ../../lib/sdk-replay.js}. */
export const replayEntryFeatureModules = [
    userIdentityFeature,
    pageRouteFeature,
    browserDimensionsFeature,
    actionFeature,
    frustrationFeature,
    sessionFeature,
    replayFeature,
];
