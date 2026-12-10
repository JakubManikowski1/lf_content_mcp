import {
  AssetImportInputSchema,
  AssetImportResultSchema,
  type AssetImportResult,
} from "../assetSchema.js";

import {
  ContentContextSchema,
  type ContentContext,
} from "../contextSchema.js";

import {
  fetchGatewayWithRetry,
  fetchGatewayReadWithRetry,
  fetchGatewayAssetOnce,
} from "./gatewayRetry.js";

import {
  ContentCapabilitiesSchema,
  type ContentCapabilities,
} from "../capabilitiesSchema.js";
import {
  DraftInputSchema,
  DraftResultSchema,
  DraftValidationResultSchema,
  type DraftValidationResult,
  type DraftResult
} from "../schema.js";

import { ImagePromptInputSchema, ImagePromptResultSchema } from "../imagePromptSchema.js";

export interface GatewayConfig {
  url: string;
  token: string;
}

export async function createDraft(
  input: unknown,
  config: GatewayConfig
): Promise<DraftResult> {
  const draft = DraftInputSchema.parse(input);

  const url = validatedGatewayUrl(config);

  const response = await fetchGatewayWithRetry(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${config.token}`
    },
    body: JSON.stringify(draft),
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error(`Content Gateway returned HTTP ${response.status}`);
  }

  return DraftResultSchema.parse(await response.json());
}


function validatedGatewayUrl(config: GatewayConfig): URL {
  if (!config.url || !config.token) {
    throw new Error("Content Gateway is not configured");
  }

  const url = new URL(config.url);

  // Local development only during the prototype.
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("Only local development endpoints are allowed");
  }

  return url;
}

async function readGateway(
  config: GatewayConfig,
  endpoint: "capabilities" | "context",
): Promise<unknown> {
  const url = validatedGatewayUrl(config);

  if (!url.pathname.endsWith("/drafts")) {
    throw new Error("Unexpected draft endpoint path");
  }

  // Resolve only the fixed sibling endpoint.
  // Never accept a URL supplied through MCP arguments.
  url.pathname = url.pathname.replace(
    /\/drafts$/,
    `/${endpoint}`,
  );

  const response = await fetchGatewayReadWithRetry(url, {
    method: "GET",
    headers: {
      "Accept": "application/json",
      "Authorization": `Bearer ${config.token}`,
    },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);

    throw new Error(
      `Content Gateway returned HTTP ${response.status}`,
    );
  }

  return response.json();
}

export async function getContentCapabilities(
  config: GatewayConfig,
): Promise<ContentCapabilities> {
  return ContentCapabilitiesSchema.parse(
    await readGateway(config, "capabilities"),
  );
}

export async function getContentContext(
  config: GatewayConfig,
): Promise<ContentContext> {
  return ContentContextSchema.parse(
    await readGateway(config, "context"),
  );
}


export async function validateDraft(
  input: unknown,
  config: GatewayConfig,
): Promise<DraftValidationResult> {
  const draft = DraftInputSchema.parse(input);
  const url = validatedGatewayUrl(config);

  if (!url.pathname.endsWith("/drafts")) {
    throw new Error("Unexpected draft endpoint path");
  }

  url.pathname =
    url.pathname.slice(0, -"/drafts".length) + "/validate";

  // Validation is a repeatable, non-mutating POST.
  const response = await fetchGatewayWithRetry(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${config.token}`,
    },
    body: JSON.stringify(draft),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);

    throw new Error(
      `Content Gateway returned HTTP ${response.status}`,
    );
  }

  return DraftValidationResultSchema.parse(
    await response.json(),
  );
}

export async function getImagePrompt(input: unknown, config: GatewayConfig) {
  const payload = ImagePromptInputSchema.parse(input);
  const url = validatedGatewayUrl(config);
  if (!url.pathname.endsWith("/drafts")) throw new Error("Unexpected draft endpoint path");
  url.pathname = url.pathname.slice(0, -"/drafts".length) + "/images/prompt/" + payload.article_id;
  const response = await fetchGatewayReadWithRetry(url, {
    method: "GET",
    headers: { Accept: "application/json", Authorization: `Bearer ${config.token}` },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  }, 768 * 1024);
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`Content Gateway returned HTTP ${response.status}`);
  }
  const result = ImagePromptResultSchema.parse(await response.json());
  if (result.article_id !== payload.article_id) throw new Error("Unexpected article reference");
  return result;
}

export async function importAsset(
  input: unknown,
  config: GatewayConfig,
): Promise<AssetImportResult> {
  const payload = AssetImportInputSchema.parse(input);
  const url = validatedGatewayUrl(config);

  if (!url.pathname.endsWith("/drafts")) {
    throw new Error("Unexpected draft endpoint path");
  }

  url.pathname =
    url.pathname.slice(0, -"/drafts".length) +
    "/assets/import";

  const response = await fetchGatewayAssetOnce(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Authorization": `Bearer ${config.token}`,
    },
    body: JSON.stringify(payload),
    redirect: "error",
  });

  return AssetImportResultSchema.parse(
    await response.json(),
  );
}
