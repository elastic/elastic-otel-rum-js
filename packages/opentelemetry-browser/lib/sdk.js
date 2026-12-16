/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag, DiagLogLevel} from '@opentelemetry/api';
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
import {createReplayCapture} from './replay/capture.js';
import {resolveReplayConfig} from './replay/config.js';
import {isReplayLog} from './replay/log-record.js';
import {createSessionManager} from './session/manager.js';
import {isValidArray, resolveExportUrls} from './utils.js';
import {OTEL_BROWSER_INSTRUMENTATION_VERSION} from './version.js';
import {createSdkFeatures} from './sdk/features.js';
import {registerSdkComponents} from './sdk/register-components.js';
import {createSdkLogSampler, createSdkTraceSampler} from './sdk/sampler.js';
import {
    createFilteredLogRecordProcessor,
    createSdkLogRecordProcessor,
    createSdkSpanProcessor,
} from './sdk/processors.js';
import {
    createOtlpBatchLogRecordProcessor,
    createOtlpBatchSpanProcessor,
} from './sdk/otlp-export.js';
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
 * @property {boolean | import('./frustration/config.js').FrustrationConfig} [frustration]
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

    /** @type {ReturnType<typeof resolveExportUrls>} */
    let exportUrls;
    try {
        exportUrls = resolveExportUrls(config.exportConfig);
    } catch (urlErr) {
        diag.error(`${/** @type {Error} */ (urlErr).message} SDK won't start.`);
        return NOOP_SDK;
    }
    const {tracesUrl, logsUrl} = exportUrls;

    /** @type {Array<string | RegExp>} */
    const ignoreFetchUrls = [tracesUrl, logsUrl];
    if (config.ignoreFetchUrls) {
        /**
         * @param {unknown} i
         * @returns {boolean}
         */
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
    const replayConfig = resolveReplayConfig(
        config.replay,
        deps.recorderFactory
    );

    const resourceAttributes = detectResource(
        {
            ...config.resourceAttributes,
            'data_stream.dataset':
                config.resourceAttributes?.['data_stream.dataset'] ?? 'browser',
        },
        serviceName,
        serviceVersion
    );

    /** @type {import('./sdk/feature.js').FeatureSpanProcessor[]} */
    const spanProcessors = [];
    /** @type {import('@opentelemetry/sdk-trace').Sampler[]} */
    const traceSamplers = [{shouldSample: () => ({decision: 2})}];

    /** @type {import('./sdk/feature.js').FeatureLogRecordProcessor[]} */
    const logProcessors = [];
    /** @type {import('./sdk/sampler.js').LogSampler[]} */
    const logSamplers = [{shouldSample: () => true}];

    const features = createSdkFeatures(config, {sessionManager});
    const componentRegistries = {
        traceSamplers,
        spanProcessors,
        logSamplers,
        logProcessors,
    };
    /** @typedef {import('./user-identity/api.js').UserApi} UserApi */
    /** @typedef {import('./session/api.js').SessionApi} SessionApi */
    /** @typedef {import('./page-route/api.js').PageRouteApi} PageRouteApi */
    /** @typedef {import('./action/api.js').ActionApi} ActionApi */
    /** @type {UserApi & SessionApi & PageRouteApi & ActionApi} */
    // @ts-expect-error - filled while registering features
    let featureApis = {};
    for (const feature of features.features) {
        registerSdkComponents(feature.components, componentRegistries);
        if (feature.api && typeof feature.api === 'object') {
            featureApis = {...featureApis, ...feature.api};
        }
    }

    const exportHeaders = config.exportConfig.headers;
    const tracesSdk = startTracesSdk({
        logLevel,
        resourceAttributes,
        contextManager: AsyncApisContextManager.enable(),
        processors: [
            createSdkSpanProcessor([
                ...spanProcessors,
                createOtlpBatchSpanProcessor(tracesUrl, exportHeaders),
            ]),
        ],
        sampler: createSdkTraceSampler(traceSamplers),
    });

    const shouldStartReplayPipeline =
        replayConfig.enabled &&
        deps.recorderFactory &&
        sessionManager &&
        typeof globalThis.window !== 'undefined';

    const telemetryLogsPipeline = createSdkLogRecordProcessor([
        ...logProcessors,
        createOtlpBatchLogRecordProcessor(logsUrl, exportHeaders),
    ]);

    /** @type {import('@opentelemetry/sdk-logs').LogRecordProcessor[]} */
    const loggerProviderProcessors = [
        createFilteredLogRecordProcessor(
            (record) => !isReplayLog(record),
            telemetryLogsPipeline
        ),
    ];

    // TODO: follow up on this. this might be the in the right check instead of sessionManager
    const sessionAttribsProcessor = logProcessors.find(
        (p) => p.name === 'SessionLogAttributesProcessor'
    );
    if (shouldStartReplayPipeline && sessionAttribsProcessor) {
        const replayLogsPipeline = createSdkLogRecordProcessor([
            sessionAttribsProcessor,
            createOtlpBatchLogRecordProcessor(logsUrl, exportHeaders),
        ]);
        loggerProviderProcessors.push(
            createFilteredLogRecordProcessor(isReplayLog, replayLogsPipeline)
        );
    }

    const logsSdk = startLogsSdk({
        logLevel,
        resourceAttributes,
        processors: loggerProviderProcessors,
    });

    if (!logsSdk.loggerProvider) {
        diag.error('Logs SDK did not start.');
        return NOOP_SDK;
    }

    const tracerProvider = tracesSdk.tracerProvider;
    const loggerProvider = logsSdk.loggerProvider;
    const sdkLogSampler = createSdkLogSampler(logSamplers);
    const restoreLoggerProvider = patchLoggerEmit(
        loggerProvider,
        sdkLogSampler
    );

    for (const feature of features.features) {
        feature.start({loggerProvider});
    }

    /** @type {import('./replay/capture.js').ReplayCapture | undefined} */
    let replayCapture;
    if (deps.recorderFactory && sessionManager && shouldStartReplayPipeline) {
        replayCapture = createReplayCapture({
            config: replayConfig,
            recorderFactory: deps.recorderFactory,
            sessionManager,
            loggerProvider: logsSdk.loggerProvider,
        });
    }

    replayCapture?.start();

    /** @param {{ignoreUrls?: any}} [cfg] */
    const withIgnoreUrls = (cfg) => {
        const ignoreUrls = [...ignoreFetchUrls];
        if (Array.isArray(cfg?.ignoreUrls)) {
            ignoreUrls.push(...cfg.ignoreUrls);
        }
        return {...cfg, ignoreUrls};
    };

    /** @type {Record<keyof InstrumentationsConfigMap, (cfg: any) => any>} */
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

    /** @type {Set<string>} */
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
    /** @type {Record<string, unknown>} */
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

    /** @type {Array<{name: string, instr: import('@opentelemetry/browser-sdk').Instrumentation}>} */
    const instrEntries = Object.entries(instrFactoriesMap).map(
        ([name, factory]) => {
            const instr = factory(instrConfigMap[name]);
            return {name, instr};
        }
    );

    for (const entry of instrEntries) {
        const {name, instr} = entry;
        // Ensure intrumentations get the providers we configured
        instr.enable({loggerProvider, tracerProvider});
        if (disableInstrumentations.has(name)) {
            instr.disable();
        }
    }

    sdkStarted = true;

    return {
        ...featureApis,
        shutdown() {
            features.shutdown();
            const shutdowns = [tracesSdk.shutdown(), logsSdk.shutdown()];
            if (replayCapture) {
                shutdowns.push(replayCapture.stop());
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
