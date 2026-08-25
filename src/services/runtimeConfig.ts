function apiBase(value: unknown, fallback: string) {
  return String(value || fallback).replace(/\/$/, "");
}

const PUBLIC_AI_API_BASE = "https://sea-ai-api.azurewebsites.net/pages/sgp-ai";

type RuntimeEnvironment = {
  DEV: boolean;
  VITE_SGP_BACKEND_ENABLED?: string;
  VITE_SGP_BACKEND_URL?: string;
  VITE_SGP_AI_API_BASE?: string;
  VITE_SGP_PARTNER_API_BASE?: string;
};

export function resolveRuntimeConfig(environment: RuntimeEnvironment) {
  const temporaryBackendEnabled = environment.VITE_SGP_BACKEND_ENABLED === "true";
  const configuredAiBase = environment.VITE_SGP_AI_API_BASE;
  const aiAdapterConfigured = Boolean(configuredAiBase);
  return {
    temporaryBackendEnabled,
    backendApiBase: apiBase(environment.VITE_SGP_BACKEND_URL, "/api"),
    aiAdapterConfigured,
    aiApiBase: apiBase(configuredAiBase, temporaryBackendEnabled ? "/api/sgp-ai" : PUBLIC_AI_API_BASE),
    aiRuntimeEnabled: temporaryBackendEnabled || aiAdapterConfigured || !environment.DEV,
    partnerApiBase: apiBase(environment.VITE_SGP_PARTNER_API_BASE, "/api/v1")
  };
}

const runtimeConfig = resolveRuntimeConfig(import.meta.env);

export const TEMPORARY_BACKEND_ENABLED = runtimeConfig.temporaryBackendEnabled;
export const BACKEND_API_BASE = runtimeConfig.backendApiBase;
export const AI_ADAPTER_CONFIGURED = runtimeConfig.aiAdapterConfigured;
export const AI_API_BASE = runtimeConfig.aiApiBase;
export const AI_RUNTIME_ENABLED = runtimeConfig.aiRuntimeEnabled;
export const PARTNER_API_BASE = runtimeConfig.partnerApiBase;
