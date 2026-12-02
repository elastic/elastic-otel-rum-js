/**
 * Wraps loggers from the global provider so `emit` respects the composed sampler.
 * Instrumentation should obtain loggers via `getLogger` after the SDK applies this patch.
 * @param {import('./sampler.js').LogSampler} sampler
 * @returns {() => void} restores the original `getLogger`
 */
export function patchLoggerEmit(sampler: import("./sampler.js").LogSampler): () => void;
