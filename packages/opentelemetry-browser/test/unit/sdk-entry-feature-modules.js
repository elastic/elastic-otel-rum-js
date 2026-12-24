/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {actionFeature} from '../../lib/action/feature.js';
import {pageRouteFeature} from '../../lib/page-route/feature.js';
import {sessionFeature} from '../../lib/session/feature.js';
import {userIdentityFeature} from '../../lib/user-identity/feature.js';

/** Keep in sync with {@link ../../lib/sdk-default.js}. */
export const defaultEntryFeatureModules = [
    userIdentityFeature,
    pageRouteFeature,
    actionFeature,
    sessionFeature,
];
