/** @typedef {import('./emit.js').ReplayRrwebEvent} ReplayRrwebEvent */
/** @typedef {import('./capture.js').ReplayRecorder} ReplayRecorder */
/**
 * @param {import('rrweb').recordOptions<import('@rrweb/types').eventWithTime>} recordOptions
 * @returns {ReplayRecorder}
 */
export function createRrwebRecorder(recordOptions: import("rrweb").recordOptions<import("@rrweb/types").eventWithTime>): ReplayRecorder;
export type ReplayRrwebEvent = import("./emit.js").ReplayRrwebEvent;
export type ReplayRecorder = import("./capture.js").ReplayRecorder;
