import {logs, trace} from '@opentelemetry/api';

globalThis.OTEL_API = {
    /**
     * @param {import('@opentelemetry/api').TracerProvider} provider 
     */
    setTracerProvider(provider) {
        trace.setGlobalTracerProvider(provider)
    },
    /**
     * @param {string} name 
     * @param {string} [version] 
     * @returns {import('@opentelemetry/api').Tracer}
     */
    getTracer(name, version) {
        return trace.getTracer(name, version);
    },
    /**
     * @param {import('@opentelemetry/api').LoggerProvider} provider 
     */
    setLoggerProvider(provider) {
        logs.setGlobalLoggerProvider(provider)
    },
    /**
     * @param {string} name 
     * @param {string} [version] 
     * @returns {import('@opentelemetry/api').Logger}
     */
    getLogger(name, version) {
        return logs.getLogger(name, version);
    }
}