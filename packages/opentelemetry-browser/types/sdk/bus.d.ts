/** @typedef {import('../session/state.js').SessionInfo} SessionInfo */
/**
 * @typedef {{
 *   'session:start': (current: SessionInfo, previous?: SessionInfo) => void;
 *   'session:end': (session: SessionInfo) => void;
 *   'session:activity': (detail: {type: string}) => void;
 * }} SdkBusEvents
 */
/**
 * @template {keyof SdkBusEvents} EventName
 * @typedef {SdkBusEvents[EventName]} SdkBusHandler
 */
/**
 * @typedef {Object} SdkBus
 * @property {<EventName extends keyof SdkBusEvents>(eventName: EventName, handler: SdkBusHandler<EventName>) => () => void} subscribe
 * @property {<EventName extends keyof SdkBusEvents>(eventName: EventName, ...args: Parameters<SdkBusHandler<EventName>>) => void} publish
 * @property {() => void} clear
 */
/**
 * @returns {SdkBus}
 */
export function createSdkBus(): SdkBus;
export type SessionInfo = import("../session/state.js").SessionInfo;
export type SdkBusEvents = {
    "session:start": (current: SessionInfo, previous?: SessionInfo) => void;
    "session:end": (session: SessionInfo) => void;
    "session:activity": (detail: {
        type: string;
    }) => void;
};
export type SdkBusHandler<EventName extends keyof SdkBusEvents> = SdkBusEvents[EventName];
export type SdkBus = {
    subscribe: <EventName extends keyof SdkBusEvents>(eventName: EventName, handler: SdkBusHandler<EventName>) => () => void;
    publish: <EventName extends keyof SdkBusEvents>(eventName: EventName, ...args: Parameters<SdkBusHandler<EventName>>) => void;
    clear: () => void;
};
