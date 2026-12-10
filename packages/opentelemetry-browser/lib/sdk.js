/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag, DiagLogLevel, logs} from '@opentelemetry/api';
import {startLogsSdk} from '@opentelemetry/browser-sdk/logs';
import {startTracesSdk} from '@opentelemetry/browser-sdk/traces';

import {DocumentLoadInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/document-load';
import {LongAnimationFrameInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/long-animation-frame';
import {NavigationInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/navigation';
import {NavigationTimingInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/navigation-timing';
import {ResourceTimingInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/resource-timing';
import {FetchInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/fetch';
import {UserActionInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/user-action';
import {XhrInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/xhr';
import {ErrorsInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/errors';
import {WebVitalsInstrumentation} from '@opentelemetry/browser-instrumentation/experimental/web-vitals';

import {AsyncApisContextManager} from './context.js';
import {createLogger} from './logging.js';
import {detectResource} from './detector.js';
import {NOOP_ACTION_API} from './action/feature.js';
import {NOOP_PAGE_ROUTE_API} from './page-route/feature.js';
import {NOOP_SESSION_API} from './session/feature.js';
import {NOOP_USER_API} from './user-identity/feature.js';
import {
    BrowserDimensionsLogRecordProcessor,
    BrowserDimensionsSpanProcessor,
} from './browser-dimensions.js';
import {
    RequestSpanProcessor,
    resolveFrustrationConfig,
    startFrustrationDetection,
} from './frustration.js';
import {createReplayCapture} from './replay/capture.js';
import {resolveReplayConfig} from './replay/config.js';
import {createSessionManager} from './session/manager.js';
import {
    SessionLogRecordProcessor,
    SessionSpanProcessor,
} from './session/processors.js';
import {isValidArray, resolveExportUrls} from './utils.js';
import {EDOT_VERSION, OTEL_BROWSER_INSTRUMENTATION_VERSION} from './version.js';
import {createSdkFeatures} from './sdk/features.js';
import {registerSdkComponents} from './sdk/register-components.js';
import {createSdkLogSampler, createSdkTraceSampler} from './sdk/sampler.js';
import {
    createSdkLogRecordProcessor,
    createSdkSpanProcessor,
} from './sdk/processors.js';
import {patchLoggerEmit} from './sdk/logger-patch.js';

/**
 * @typedef {{
 *  "document-load": import('@opentelemetry/browser-instrumentation/experimental/document-load').DocumentLoadInstrumentationConfig;
 *  "long-animation-frame": import('@opentelemetry/browser-instrumentation/experimental/long-animation-frame').LongAnimationFrameInstrumentationConfig;
 *  "navigation": import('@opentelemetry/browser-instrumentation/experimental/navigation').NavigationInstrumentationConfig;
 *  "navigation-timing": import('@opentelemetry/browser-instrumentation/experimental/navigation-timing').NavigationTimingInstrumentationConfig;
 *  "resource-timing": import('@opentelemetry/browser-instrumentation/experimental/resource-timing').ResourceTimingInstrumentationConfig;
 *  "fetch": import('@opentelemetry/browser-instrumentation/experimental/fetch').FetchInstrumentationConfig;
 *  "user-action": import('@opentelemetry/browser-instrumentation/experimental/user-action').UserActionInstrumentationConfig;
 *  "xhr": import('@opentelemetry/browser-instrumentation/experimental/xhr').XhrInstrumentationConfig;
 *  "errors": import('@opentelemetry/browser-instrumentation/experimental/errors').ErrorsInstrumentationConfig;
 *  "web-vitals": import('@opentelemetry/browser-instrumentation/experimental/web-vitals').WebVitalsInstrumentationConfig;
 * }} InstrumentationsConfigMap
 */

/**
 * Configuration that is defined in upstream SDK
 * @typedef {Object} SdkConfig
 * @property {boolean} [disabled]
 * @property {Lowercase<keyof typeof import('@opentelemetry/api').DiagLogLevel>} [logLevel]
 * @property {string} [serviceName]
 * @property {string} [serviceVersion]
 * @property {import('@opentelemetry/api').Attributes} [resourceAttributes]
 * @property {{url?: string; tracesUrl?: string; logsUrl?: string; headers?: Record<string, string>}} [exportConfig]
 */

/**
 * Configuration properties that are only in EDOT
 * @typedef {Object} EdotConfig
 * @property {Partial<InstrumentationsConfigMap>} [instrumentations]
 * @property {import('./session/config.js').SessionConfig} [session]
 * @property {import('./page-route/config.js').PageRouteConfig} [pageRoute]
 * @property {boolean | import('./frustration.js').FrustrationConfig} [frustration]
 * @property {import('./replay/types.js').ReplayConfig} [replay]
 * @property {Array<string | RegExp>} [ignoreFetchUrls]
 * @property {Array<keyof InstrumentationsConfigMap>} [disableInstrumentations]
 */
/**
 * @typedef {SdkConfig & EdotConfig} BrowserSdkConfiguration
 */

/**
 * @typedef {Object} BrowserSdk
 * @property {() => Promise<void>} shutdown
 * @property {import('./session/api.js').SessionApi['getSession']} getSession
 * @property {import('./session/api.js').SessionApi['observe']} observe
 * @property {import('./session/api.js').SessionApi['endSession']} endSession
 * @property {import('./user-identity/api.js').UserApi['setUser']} setUser
 * @property {import('./user-identity/api.js').UserApi['clearUser']} clearUser
 * @property {import('./page-route/api.js').PageRouteApi['setPageRoute']} setPageRoute
 * @property {import('./action/api.js').ActionApi['addAction']} addAction
 */

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/**
 * @param {string} version
 * @returns {string}
 */
const instrumentationDocsUrl = (version) =>
    `https://github.com/open-telemetry/opentelemetry-browser/tree/browser-instrumentation-v${version}/packages/instrumentation#readme`;

// SDK returned when invalid config or some error happens at start
/** @type {BrowserSdk} */
const NOOP_SDK = {
    shutdown: () => Promise.resolve(),
    ...NOOP_SESSION_API,
    ...NOOP_USER_API,
    ...NOOP_PAGE_ROUTE_API,
    ...NOOP_ACTION_API,
};

// To control multiple calls to `startBrowserSdk`
let sdkStarted = false;

/** @typedef { 'logLevel' | 'serviceName' | 'resourceAttributes' | 'exportConfig'} DefaultConfigProps*/
/** @type {Required<Pick<BrowserSdkConfiguration, DefaultConfigProps>>} */
const defaultConfig = {
    logLevel: 'info',
    serviceName: 'unknown_service:web',
    resourceAttributes: {},
    exportConfig: {
        url: 'http://localhost:4318',
    },
};

/**
 * Inserts canary-only span/log processors before session enrichment processors.
 * @param {import('@opentelemetry/sdk-trace').SpanProcessor[]} spanProcessors
 * @param {import('@opentelemetry/sdk-logs').LogRecordProcessor[]} logProcessors
 * @param {{
 *  dimensionsSpan: BrowserDimensionsSpanProcessor,
 *  dimensionsLog: BrowserDimensionsLogRecordProcessor,
 *  frustrationRequest?: RequestSpanProcessor,
 * }} canaryProcessors
 */
function insertCanaryProcessors(spanProcessors, logProcessors, canaryProcessors) {
    const {dimensionsSpan, dimensionsLog, frustrationRequest} = canaryProcessors;
    const sessionSpanIdx = spanProcessors.findIndex(
        (p) => p instanceof SessionSpanProcessor
    );
    const sessionLogIdx = logProcessors.findIndex(
        (p) => p instanceof SessionLogRecordProcessor
    );

    const extraSpan = frustrationRequest
        ? [dimensionsSpan, frustrationRequest]
        : [dimensionsSpan];
    const extraLog = [dimensionsLog];

    if (sessionSpanIdx >= 0) {
        spanProcessors.splice(sessionSpanIdx, 0, ...extraSpan);
    } else {
        spanProcessors.push(...extraSpan);
    }
    if (sessionLogIdx >= 0) {
        logProcessors.splice(sessionLogIdx, 0, ...extraLog);
    } else {
        logProcessors.push(...extraLog);
    }
}

/**
 * @param {BrowserSdkConfiguration} cfg
 * @param {{ recorderFactory?: import('./replay/capture.js').ReplayRecorderFactory }} [deps]
 * @returns {BrowserSdk}
 */
export function startBrowserSdkWithDeps(cfg = {}, deps = {}) {
    if (sdkStarted || cfg.disabled) {
        return NOOP_SDK;
    }

    /** @type {keyof typeof import('@opentelemetry/api').DiagLogLevel} */
    // @ts-expect-error - `createLogger` handles upercasing and wrong values
    const logLevel = cfg.logLevel ?? defaultConfig.logLevel;
    diag.setLogger(createLogger({logLevel}), {logLevel: DiagLogLevel.ALL});
    diag.debug(`Browser SDK intialization`, cfg);

    const {serviceName, serviceVersion} = cfg;
    const config = {...defaultConfig, ...cfg};

    let exportUrls;
    try {
        exportUrls = resolveExportUrls(config.exportConfig);
    } catch (urlErr) {
        diag.error(`${/** @type {Error} */ (urlErr).message} SDK won't start.`);
        return NOOP_SDK;
    }
    const {tracesUrl, logsUrl} = exportUrls;

    const ignoreFetchUrls = [tracesUrl, logsUrl];
    if (config.ignoreFetchUrls) {
        const isValidIgnore = (i) =>
            typeof i === 'string' || i instanceof RegExp;
        if (isValidArray(config.ignoreFetchUrls, isValidIgnore)) {
            ignoreFetchUrls.push(...config.ignoreFetchUrls);
        } else {
            diag.error(
                `The value "${config.ignoreFetchUrls}" for "ignoreFetchUrls" configuration is not valid. SDK won't start.`
            );
            return NOOP_SDK;
        }
    }

    const sessionManager = createSessionManager(config.session);
    const frustrationConfig = resolveFrustrationConfig(config.frustration);
    const replayConfig = resolveReplayConfig(
        config.replay,
        deps.recorderFactory
    );

    const resourceAttributes = detectResource(
        {
            ...config.resourceAttributes,
            'data_stream.dataset':
                config.resourceAttributes?.['data_stream.dataset'] ??
                'browser',
        },
        serviceName,
        serviceVersion
    );

    diag.disable();

    const spanProcessors = [];
    const traceSamplers = [{shouldSample: () => ({decision: 2})}];

    const tracesSdk = startTracesSdk({
        logLevel,
        resourceAttributes,
        contextManager: AsyncApisContextManager.enable(),
        processors: [createSdkSpanProcessor(spanProcessors)],
        sampler: createSdkTraceSampler(traceSamplers),
        exportConfig: {
            url: tracesUrl,
            headers: config.exportConfig.headers,
        },
    });

    const logProcessors = [];
    const logSamplers = [{shouldSample: () => true}];
    const sdkLogSampler = createSdkLogSampler(logSamplers);

    const logsSdk = startLogsSdk({
        logLevel,
        resourceAttributes,
        processors: [createSdkLogRecordProcessor(logProcessors)],
        exportConfig: {
            url: logsUrl,
            headers: config.exportConfig.headers,
        },
    });

    const restoreLoggerProvider = patchLoggerEmit(sdkLogSampler);

    const features = createSdkFeatures(config, {sessionManager});
    const componentRegistries = {
        traceSamplers,
        spanProcessors,
        logSamplers,
        logProcessors,
    };
    let featureApis = {};
    for (const feature of features.features) {
        registerSdkComponents(feature.components, componentRegistries);
        if (feature.api && typeof feature.api === 'object') {
            featureApis = {...featureApis, ...feature.api};
        }
    }

    /** @type {ReturnType<typeof startFrustrationDetection> | undefined} */
    let frustration;
    let frustrationRequestProcessor;
    if (frustrationConfig) {
        frustrationRequestProcessor = new RequestSpanProcessor({
            requestStarted: (span) => frustration?.requestStarted(span),
            requestEnded: (span) => frustration?.requestEnded(span),
        });
    }

    insertCanaryProcessors(spanProcessors, logProcessors, {
        dimensionsSpan: new BrowserDimensionsSpanProcessor(),
        dimensionsLog: new BrowserDimensionsLogRecordProcessor(),
        frustrationRequest: frustrationRequestProcessor,
    });

    for (const feature of features.features) {
        feature.start();
    }

    const shouldStartReplayPipeline =
        replayConfig.enabled &&
        deps.recorderFactory &&
        sessionManager &&
        typeof globalThis.window !== 'undefined';
    let replayLogsSdk;
    if (shouldStartReplayPipeline) {
        const startedReplayLogs = startLogsSdk({
            logLevel,
            resourceAttributes,
            setGlobals: false,
            processors: [
                new SessionLogRecordProcessor({
                    manager: sessionManager,
                    incrementSessionSequence: false,
                }),
            ],
            exportConfig: {
                url: logsUrl,
                headers: config.exportConfig.headers,
            },
        });
        if (startedReplayLogs.loggerProvider) {
            replayLogsSdk = startedReplayLogs;
        } else {
            diag.warn('Replay logs pipeline did not start.');
        }
    }

    let replayCapture;
    if (
        deps.recorderFactory &&
        sessionManager &&
        replayLogsSdk?.loggerProvider
    ) {
        replayCapture = createReplayCapture({
            config: replayConfig,
            recorderFactory: deps.recorderFactory,
            sessionManager,
            replayLogsSdk:
                /** @type {import('./replay/capture.js').ReplayLogsSdk} */ (
                    replayLogsSdk
                ),
        });
    }

    if (frustrationConfig) {
        frustration = startFrustrationDetection(
            logs.getLogger(EDOT_SCOPE_NAME, EDOT_VERSION),
            frustrationConfig
        );
    }

    replayCapture?.start();

    const withIgnoreUrls = (cfg) => {
        const ignoreUrls = [...ignoreFetchUrls];
        if (Array.isArray(cfg?.ignoreUrls)) {
            ignoreUrls.push(...cfg.ignoreUrls);
        }
        return {...cfg, ignoreUrls};
    };

    const instrFactoriesMap = {
        'document-load': (cfg) => new DocumentLoadInstrumentation(cfg),
        'long-animation-frame': (cfg) =>
            new LongAnimationFrameInstrumentation(cfg),
        navigation: (cfg) => new NavigationInstrumentation(cfg),
        'navigation-timing': (cfg) => new NavigationTimingInstrumentation(cfg),
        'resource-timing': (cfg) =>
            new ResourceTimingInstrumentation(withIgnoreUrls(cfg)),
        fetch: (cfg) => new FetchInstrumentation(withIgnoreUrls(cfg)),
        'user-action': (cfg) => new UserActionInstrumentation(cfg),
        xhr: (cfg) => new XhrInstrumentation(withIgnoreUrls(cfg)),
        errors: (cfg) => new ErrorsInstrumentation(cfg),
        'web-vitals': (cfg) => new WebVitalsInstrumentation(cfg),
    };

    const disableInstrumentations = new Set();
    if (config.disableInstrumentations) {
        if (
            isValidArray(
                config.disableInstrumentations,
                (i) => typeof i === 'string'
            )
        ) {
            config.disableInstrumentations.forEach((name) => {
                if (Object.hasOwn(instrFactoriesMap, name)) {
                    disableInstrumentations.add(name);
                } else {
                    diag.warn(
                        `Can't disable instrumentation with name "${name}". It is not in the list of available instrumentations`
                    );
                }
            });
        } else {
            diag.warn(
                `Configuration option "disableInstrumentations" must be an array of strings. Instead found "${config.disableInstrumentations}"`
            );
        }
    }

    const instrConfigType = typeof config.instrumentations;
    let instrConfigMap = {};
    if (instrConfigType !== 'undefined') {
        const docsUrl = instrumentationDocsUrl(
            OTEL_BROWSER_INSTRUMENTATION_VERSION
        );
        diag.warn(
            `Manual configuration of instrumentations is not recommended. The current options supported are documented in ${docsUrl}`
        );
        if (instrConfigType !== 'object') {
            diag.warn(
                `Configuration option "instrumentations" must be an object. Instead found "${config.instrumentations}"`
            );
        } else {
            instrConfigMap = {...config.instrumentations};
        }
    }

    const instrEntries = Object.entries(instrFactoriesMap).map(
        ([name, factory]) => {
            const instr = factory(instrConfigMap[name]);
            return {name, instr};
        }
    );

    for (const entry of instrEntries) {
        const {name, instr} = entry;
        instr.enable();
        if (disableInstrumentations.has(name)) {
            instr.disable();
        }
    }

    sdkStarted = true;

    return {
        ...featureApis,
        shutdown() {
            frustration?.stop();
            features.shutdown();
            const shutdowns = [tracesSdk.shutdown(), logsSdk.shutdown()];
            if (replayCapture) {
                shutdowns.push(replayCapture.stop());
            }
            if (replayLogsSdk) {
                shutdowns.push(replayLogsSdk.shutdown());
            }
            instrEntries.forEach((e) => e.instr.disable());
            return Promise.allSettled(shutdowns).then((results) => {
                restoreLoggerProvider();
                for (const res of results) {
                    if (res.status === 'rejected') {
                        diag.warn(
                            `Error shutting down SDK. Reason: ${res.reason}`
                        );
                    }
                }
            });
        },
    };
}

/**
 * @param {BrowserSdkConfiguration} [cfg]
 * @returns {BrowserSdk}
 */
export function startBrowserSdk(cfg = {}) {
    return startBrowserSdkWithDeps(cfg, {});
}