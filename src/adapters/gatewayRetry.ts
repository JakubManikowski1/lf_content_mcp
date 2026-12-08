import { setTimeout as sleep } from 'node:timers/promises';

const BACKOFF_MS = [500, 1500, 3000];

const RETRY_STATUS = new Set([502, 503, 504]);

const TRANSIENT_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
]);

function isTransient(
  error: unknown,
  depth = 0,
): boolean {
  if (
    !error ||
    typeof error !== 'object' ||
    depth > 4
  ) return false;

  const e = error as {
    code?: string;
    cause?: unknown;
    errors?: unknown[];
  };

  return TRANSIENT_CODES.has(e.code ?? '') ||
    isTransient(e.cause, depth + 1) ||
    (
      Array.isArray(e.errors) &&
      e.errors.some(x => isTransient(x, depth + 1))
    );
}

async function bufferSuccess(
  response: Response,
  maxResponseBytes = 65536,
): Promise<Response> {
  if (!response.body) return response;

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];

  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > maxResponseBytes) {
        await reader.cancel().catch(() => undefined);

        throw new Error(
          `Gateway response exceeds ${maxResponseBytes / 1024} KiB`,
        );
      }

      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  const headers = new Headers(response.headers);

  for (const name of [
    'content-length',
    'content-encoding',
    'transfer-encoding',
  ]) {
    headers.delete(name);
  }

  return new Response(
    Buffer.concat(chunks).toString('utf8'),
    {
      status: response.status,
      statusText: response.statusText,
      headers,
    },
  );
}

// Only use for the idempotent, draft-only Gateway POST.
export async function fetchGatewayWithRetry(
  input: Parameters<typeof fetch>[0],
  init: RequestInit = {},
): Promise<Response> {
  if (
    init.method?.toUpperCase() !== 'POST' ||
    typeof init.body !== 'string'
  ) {
    throw new Error(
      'Gateway retry requires a repeatable POST body',
    );
  }

  return fetchRepeatableGatewayRequest(input, init);
}

export async function fetchGatewayReadWithRetry(
  input: Parameters<typeof fetch>[0],
  init: RequestInit = {},
  maxResponseBytes = 65536,
): Promise<Response> {
  if (
    init.method?.toUpperCase() !== 'GET' ||
    init.body != null
  ) {
    throw new Error('Gateway read requires a bodyless GET');
  }

  return fetchRepeatableGatewayRequest(input, init, maxResponseBytes);
}

async function fetchRepeatableGatewayRequest(
  input: Parameters<typeof fetch>[0],
  init: RequestInit,
  maxResponseBytes = 65536,
): Promise<Response> {
  const total = AbortSignal.timeout(10000);

  const budget = init.signal
    ? AbortSignal.any([total, init.signal])
    : total;

  for (
    let attempt = 0;
    attempt <= BACKOFF_MS.length;
    attempt++
  ) {
    budget.throwIfAborted();

    const deadline = AbortSignal.timeout(2500);

    const signal = AbortSignal.any([
      budget,
      deadline,
    ]);

    const last = attempt === BACKOFF_MS.length;

    try {
      const response = await fetch(input, {
        ...init,
        signal,
        redirect: 'error',
      });

      // Consume the complete success response within
      // the retry boundary. A truncated 201 can be retried.
      if (response.ok) {
        return await bufferSuccess(response, maxResponseBytes);
      }

      if (
        last ||
        !RETRY_STATUS.has(response.status)
      ) {
        return response;
      }

      await response.body?.cancel()
        .catch(() => undefined);
    } catch (error) {
      budget.throwIfAborted();

      const timedOut =
        deadline.aborted &&
        error instanceof Error &&
        ['TimeoutError', 'AbortError'].includes(
          error.name,
        );

      if (
        last ||
        (!timedOut && !isTransient(error))
      ) {
        throw error;
      }
    }

    await sleep(
      BACKOFF_MS[attempt],
      undefined,
      { signal: budget },
    );
  }

  throw new Error('Gateway retry exhausted');
}

// Image processing has a different latency budget.
// Do not automatically retry an active import.
export async function fetchGatewayAssetOnce(
  input: Parameters<typeof fetch>[0],
  init: RequestInit,
): Promise<Response> {
  if (
    init.method !== "POST" ||
    typeof init.body !== "string"
  ) {
    throw new Error("Asset import requires a JSON POST");
  }

  const deadline = AbortSignal.timeout(40000);

  const signal = init.signal
    ? AbortSignal.any([deadline, init.signal])
    : deadline;

  const response = await fetch(input, {
    ...init,
    signal,
    redirect: "error",
  });

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);

    throw new Error(
      `Content Gateway returned HTTP ${response.status}`,
    );
  }

  return bufferSuccess(response);
}
