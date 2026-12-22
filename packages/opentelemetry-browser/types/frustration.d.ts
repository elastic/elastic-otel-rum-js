export { startFrustrationDetection } from "./frustration/dom.js";
export { RequestSpanProcessor } from "./frustration/processor.js";
export type FrustrationConfig = import("./frustration/config.js").FrustrationConfig;
export { normalizeFrustrationConfig, resolveFrustrationConfig } from "./frustration/config.js";
