/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createReadStream, lstatSync, readFileSync} from 'fs';
import {createServer} from 'http';

const server = createServer((req, res) => {
    // sanitize the path
    const url = new URL(`http://localhost${req.url}`);

    // this is for the ping that playwright does before testing
    if (url.pathname === '/') {
        res.writeHead(200, 'OK');
        res.end('Hello World!!!');
        return;
    }

    const fileUrl = new URL(`.${url.pathname}`, import.meta.url);
    const lstat = lstatSync(fileUrl, {throwIfNoEntry: false});

    if (lstat && lstat.isFile()) {
        // Assets are meant to be only HTML pages but we could allow others
        if (fileUrl.pathname.endsWith('.html')) {
            const origHtml = readFileSync(fileUrl, {encoding: 'utf-8'});
            const config = url.searchParams.get('config') || '{}';
            const jsSync = url.searchParams.get('sync') === 'true';
            const bundle =
                url.searchParams.get('bundle') === 'replay' ? 'replay' : 'core';

            // inject the EDOT with config
            res.end(
                injectSdk(
                    origHtml,
                    JSON.parse(decodeURIComponent(config)),
                    jsSync,
                    bundle
                )
            );
            return;
        }

        // For the rest just pipe
        const fileStream = createReadStream(fileUrl);
        if (fileUrl.pathname.endsWith('.js')) {
            res.setHeader('content-type', 'application/javascript');
        } else if (fileUrl.pathname.endsWith('.css')) {
            res.setHeader('content-type', 'text/css');
        }
        fileStream.pipe(res);
    } else {
        // sanitize the path
        const url = new URL(`http://localhost${req.url}`);
        const [_, firstSegment, secondSegment] = url.pathname.split('/');

        // anythign starting with "/v1/*" will be dumped here
        // to show the traces, metrics & logs exports
        if (firstSegment === 'v1') {
            /** @type {Uint8Array[]} */
            const chunks = [];
            const signal = secondSegment;
            req.on('data', (chunk) => chunks.push(chunk));
            req.on('end', () => {
                try {
                    const text = Buffer.concat(chunks).toString('utf-8');
                    const pretty = JSON.stringify(JSON.parse(text), null, 4);
                    // TODO: offer summary option ???
                    console.log(`Data in ${signal} => ${pretty}`);
                } catch (error) {
                    console.log(`Error in ${signal} => ${error}`);
                }
            });
            res.writeHead(200, 'OK', {'content-type': 'application/json'});
            res.end(JSON.stringify({ok: 1}));
            return;
        }

        // Not found
        res.writeHead(404, 'Not Found');
        res.end();
    }
});

server.listen(3000);
console.log(`server listening to http://localhost:3000`);

// -- helper functions

/**
 * Injects the EDOT script tag with the given configuraiton in sync or async mode
 * @param {string} html
 * @param {Record<string, any>} config
 * @param {boolean} jsSync
 * @param {'core' | 'replay'} bundle
 * @returns
 */
function injectSdk(html, config, jsSync, bundle) {
    const placeholder = '<!-- EDOT_PLACEHOLDER (DO NOT REMOVE)-->';
    const script =
        bundle === 'replay'
            ? 'elastic-otel-browser-replay.min.js'
            : 'elastic-otel-browser.min.js';
    const codeAsync = `
        <script>
        // Same pattern as https://www.elastic.co/docs/reference/apm/agents/rum-js/install-agent#_asynchronous_non_blocking_pattern
        ;(function(d, s, c) {
            var j = d.createElement(s),
                t = d.getElementsByTagName(s)[0];
            j.src = '/assets/${script}';
            j.onload = function() { globalThis.edotBrowser = startBrowserSdk(c); };
            t.parentNode.insertBefore(j, t);
        })(document, 'script', ${JSON.stringify(config)})
        </script>
    `;
    const codeSync = `
        <script src="/assets/${script}"></script>
        <script>
            globalThis.edotBrowser = startBrowserSdk(${JSON.stringify(config)});
        </script>
    `;

    return html.replace(placeholder, jsSync ? codeSync : codeAsync);
}
