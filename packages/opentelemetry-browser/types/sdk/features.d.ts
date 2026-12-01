/** @typedef {import('@opentelemetry/sdk-trace').Sampler} Sampler */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/**
 * @typedef {Object} SdkFeatures
 * @property {ReturnType<typeof createSessionFeature>} session
 * @property {() => void} shutdown
 */
/**
 * @returns {SdkFeatures}
 */
export function createSdkFeatures(): SdkFeatures;
export type Sampler = import("@opentelemetry/sdk-trace").Sampler;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type SdkFeatures = {
    session: ReturnType<typeof createSessionFeature>;
    shutdown: () => void;
};
import { createSessionFeature } from '../session.js';
