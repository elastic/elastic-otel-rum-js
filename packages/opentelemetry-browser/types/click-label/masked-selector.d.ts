/**
 * Selector of the elements the app marks as sensitive for session replay, so
 * their text is not used as a label whether replay is on or not.
 * @param {import('../replay/types.js').ReplayPrivacyConfig | undefined} privacy
 * @returns {string}
 */
export function buildMaskedSelector(privacy: import("../replay/types.js").ReplayPrivacyConfig | undefined): string;
