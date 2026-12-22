/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {readFileSync} from 'node:fs';

const [defaultBundlePath, replayBundlePath] = process.argv.slice(2);
if (!defaultBundlePath || !replayBundlePath) {
    console.error(
        'Usage: node verify-dual-entry.mjs DEFAULT_BUNDLE REPLAY_BUNDLE'
    );
    process.exit(1);
}

const defaultSrc = readFileSync(defaultBundlePath, 'utf8');
const replaySrc = readFileSync(replayBundlePath, 'utf8');

/**
 * rrweb runtime (not semconv `rrweb/2` strings) — only present when
 * `@elastic/opentelemetry-browser/replay` is bundled.
 */
const RRWEB_RUNTIME_MARKERS = [
    'createRrwebRecorder',
    '__rrwebUntaintedMutationObserver',
    'rrweb-recorder',
    'node_modules/rrweb',
];

/**
 * @param {string} source
 * @param {string[]} markers
 */
function includesAny(source, markers) {
    return markers.some((marker) => source.includes(marker));
}

assert.ok(
    !includesAny(defaultSrc, RRWEB_RUNTIME_MARKERS),
    `${defaultBundlePath} must not bundle rrweb (use @elastic/opentelemetry-browser, not /replay)`
);
assert.ok(
    includesAny(replaySrc, RRWEB_RUNTIME_MARKERS),
    `${replayBundlePath} must bundle rrweb via @elastic/opentelemetry-browser/replay`
);
assert.ok(
    replaySrc.includes('createReplayCapture'),
    `${replayBundlePath} must include session replay capture`
);

assert.ok(
    replaySrc.length > defaultSrc.length * 1.2,
    `expected replay bundle to be materially larger than default (replay=${replaySrc.length}, default=${defaultSrc.length})`
);
