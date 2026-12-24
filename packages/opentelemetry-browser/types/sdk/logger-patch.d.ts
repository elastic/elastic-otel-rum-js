/**
 * Patches `LoggerProvider.getLogger` so each logger's `enabled` consults the composed
 * {@link import('./sampler.js').LogSampler} and `emit` defers to `enabled` before the delegate.
 * See {@link LogSampler} for the sampling contract.
 * @param {import('@opentelemetry/api').LoggerProvider} loggerProvider
 * @param {import('./sampler.js').LogSampler} sampler
 * @returns {() => void} restores the original `getLogger`
 */
export function patchLoggerEmit(loggerProvider: import("@opentelemetry/api").LoggerProvider, sampler: import("./sampler.js").LogSampler): () => void;
