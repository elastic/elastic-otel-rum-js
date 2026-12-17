import type { SessionInfo } from "../session/state.js";
export type SdkBusEvents = {
    "session:start": (current: SessionInfo, previous?: SessionInfo) => void;
    "session:end": (session: SessionInfo) => void;
};
export type SdkBusHandler<EventName extends keyof SdkBusEvents> = SdkBusEvents[EventName];
export type SdkBus = {
    subscribe: <EventName extends keyof SdkBusEvents>(eventName: EventName, handler: SdkBusHandler<EventName>) => () => void;
    publish: <EventName extends keyof SdkBusEvents>(eventName: EventName, ...args: Parameters<SdkBusHandler<EventName>>) => void;
    clear: () => void;
};
export function createSdkBus(): SdkBus;