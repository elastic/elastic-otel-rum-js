/**
 * Per input-type masking flags for rrweb `maskInputOptions`. Mirrors
 * rrweb-snapshot without a package type dependency in published `.d.ts` files.
 */
export type ReplayMaskInputOptions = Partial<Record<"color" | "date" | "datetime-local" | "email" | "month" | "number" | "range" | "search" | "tel" | "text" | "time" | "url" | "week" | "textarea" | "select" | "password" | "hidden", boolean>>;
/**
 * Options object passed to rrweb `record()`. Kept as a local typedef so core
 * package types do not depend on `rrweb` or `@rrweb/types`.
 */
export type RrwebRecordOptions = Record<string, unknown>;
export type ReplayPrivacyConfig = {
    maskAllInputs?: boolean | undefined;
    maskTextSelector?: string | string[] | undefined;
    blockSelector?: string | string[] | undefined;
    blockClass?: string | undefined;
    ignoreClass?: string | undefined;
    maskInputOptions?: Partial<Record<"number" | "text" | "search" | "select" | "textarea" | "time" | "hidden" | "color" | "date" | "datetime-local" | "email" | "month" | "range" | "tel" | "url" | "week" | "password", boolean>> | undefined;
};
export type ReplayConfig = {
    enabled?: boolean | undefined;
    sampleRate?: number | undefined;
    errorSampleRate?: number | undefined;
    privacy?: ReplayPrivacyConfig | undefined;
};
export type NormalizedReplayPrivacy = {
    maskAllInputs: boolean;
    maskTextSelector: string[] | undefined;
    blockSelector: string[] | undefined;
    blockClass: string | undefined;
    ignoreClass: string | undefined;
    maskInputOptions: ReplayMaskInputOptions | undefined;
};
export type NormalizedReplayConfig = {
    enabled: boolean;
    sampleRate: number;
    errorSampleRate: number;
    privacy: NormalizedReplayPrivacy;
    /**
     * from `session.sampleRate` at SDK init
     */
    exportsWithoutSession: boolean;
};
