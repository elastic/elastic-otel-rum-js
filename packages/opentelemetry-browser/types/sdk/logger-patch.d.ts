/**
 * Patches `LoggerProvider.getLogger` so each logger's `emit` consults the composed
 * {@link import('./sampler.js').LogSampler} before calling the delegate. See {@link LogSampler}
 * for when sampling runs and what implementers should expect.
 * @param {import('./sampler.js').LogSampler} sampler
 * @returns {() => void} restores the original `getLogger`
 */
export function patchLoggerEmit(sampler: import("./sampler.js").LogSampler): () => void;
