/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {record} from 'rrweb';

import {diag} from '@opentelemetry/api';

/** @typedef {import('./emit.js').ReplayRrwebEvent} ReplayRrwebEvent */
/** @typedef {import('./capture.js').ReplayRecorder} ReplayRecorder */

/**
 * @param {import('rrweb').recordOptions<import('@rrweb/types').eventWithTime>} recordOptions
 * @returns {ReplayRecorder}
 */
export function createRrwebRecorder(recordOptions) {
    /** @type {import('@rrweb/types').listenerHandler | undefined} */
    let stopRecording;

    return {
        /** @param {(event: ReplayRrwebEvent) => void} onEvent */
        start(onEvent) {
            if (typeof document === 'undefined') {
                diag.warn('Session replay recording requires a browser DOM.');
                return;
            }
            stopRecording?.();
            stopRecording = record({
                ...recordOptions,
                /**
                 * @param {import('@rrweb/types').eventWithTime} event
                 */
                emit(event) {
                    onEvent({
                        type: event.type,
                        timestamp: event.timestamp,
                        data: event.data,
                    });
                },
            });
        },
        stop() {
            stopRecording?.();
            stopRecording = undefined;
        },
    };
}
