/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {nodeResolve} from '@rollup/plugin-node-resolve';

/** @type {import('rollup').RollupOptions} */
const shared = {
    context: 'window',
    external: [],
    plugins: [
        nodeResolve({
            browser: true,
            mainFields: ['browser', 'module', 'main'],
        }),
    ],
};

/** @type {import('rollup').RollupOptions[]} */
export default [
    {
        ...shared,
        input: 'src/index.js',
        output: {
            file: 'build/default.js',
            format: 'iife',
            sourcemap: true,
        },
    },
    {
        ...shared,
        input: 'src/replay.js',
        output: {
            file: 'build/replay.js',
            format: 'iife',
            sourcemap: true,
        },
    },
];
