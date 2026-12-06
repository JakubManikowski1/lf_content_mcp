import { fetchGatewayWithRetry } from "./gatewayRetry.js";
import {
  DraftInputSchema,
  DraftResultSchema,
  type DraftResult
} from "../schema.js";

export interface GatewayConfig {
  url: string;
  token: string;
}

export async function createDraft(
  input: unknown,
  config: GatewayConfig
): Promise<DraftResult> {
  const draft = DraftInputSchema.parse(input);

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
