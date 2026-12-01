export type ReplayPrivacyConfig = {
    maskAllInputs?: boolean | undefined;
    maskTextSelector?: string | undefined;
    blockSelector?: string | undefined;
    blockClass?: string | undefined;
    ignoreClass?: string | undefined;
    maskInputOptions?: Partial<{
        color: boolean;
        date: boolean;
        'datetime-local': boolean;
        email: boolean;
        month: boolean;
        number: boolean;
        range: boolean;
        search: boolean;
        tel: boolean;
        text: boolean;
        time: boolean;
        url: boolean;
        week: boolean;
        textarea: boolean;
        select: boolean;
        password: boolean;
    }> | undefined;
};
export type ReplayConfig = {
    enabled?: boolean | undefined;
    sampleRate?: number | undefined;
    errorSampleRate?: number | undefined;
    privacy?: ReplayPrivacyConfig | undefined;
};
export type NormalizedReplayPrivacy = {
    maskAllInputs: boolean;
    maskTextSelector: string | undefined;
    blockSelector: string | undefined;
    blockClass: string | undefined;
    ignoreClass: string | undefined;
    maskInputOptions: import("rrweb-snapshot").MaskInputOptions | undefined;
};
export type NormalizedReplayConfig = {
    enabled: boolean;
    sampleRate: number;
    errorSampleRate: number;
    privacy: NormalizedReplayPrivacy;
};
