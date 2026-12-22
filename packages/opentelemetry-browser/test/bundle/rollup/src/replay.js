/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {startBrowserSdk} from '@elastic/opentelemetry-browser/replay';

startBrowserSdk({replay: {enabled: true}});
