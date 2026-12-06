import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';

import {
  fetchGatewayWithRetry,
} from '../dist/adapters/gatewayRetry.js';

const body = JSON.stringify({
  title: 'Retry test',
  lead: 'Lead',
  body_markdown: 'Body',
});

const result = {
  id: 'draft-id',
  status: 'draft',
  published: false,
};

async function gateway(t, handler) {
  const requests = [];

  const server = createServer(async (req, res) => {
    const chunks = [];

    for await (const chunk of req) {
      chunks.push(chunk);
    }

    requests.push({
      body: Buffer.concat(chunks).toString(),
      authorization: req.headers.authorization,
      url: req.url,
    });

    handler(res, requests.length);
  });

  server.listen(0, '127.0.0.1');

  await once(server, 'listening');

  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));

  const port = server.address().port;

  const url = `http://127.0.0.1:${port}/drafts`;

  return {
    requests,

    call: signal => fetchGatewayWithRetry(url, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test',
        'Content-Type': 'application/json',
      },
      body,
      signal,
    }),
  };
}

function success(res) {
  res.writeHead(201, {
    'Content-Type': 'application/json',
  });

  res.end(JSON.stringify(result));
}

function unavailable(res, status = 503) {
  res.writeHead(status);
  res.end();
}

function identical(requests, count) {
  assert.equal(requests.length, count);

  for (const req of requests) {
    assert.deepEqual(req, {
      body,
      authorization: 'Bearer test',
      url: '/drafts',
    });
  }
}

test('success is never repeated', async t => {
  const g = await gateway(t, success);

  assert.deepEqual(
    await (await g.call()).json(),
    result,
  );

  identical(g.requests, 1);
});

test('retries 502/503/504 with identical payload and token', async t => {
  const g = await gateway(t, (res, n) =>
    n <= 3
      ? unavailable(res, [502, 503, 504][n - 1])
      : success(res),
  );

  assert.deepEqual(
    await (await g.call()).json(),
    result,
  );

  identical(g.requests, 4);
});

test('retries a lost connection before headers', async t => {
  const g = await gateway(t, (res, n) =>
    n === 1 ? res.destroy() : success(res),
  );

  assert.deepEqual(
    await (await g.call()).json(),
    result,
  );

  identical(g.requests, 2);
});

test('retries a truncated 201 response', async t => {
  const g = await gateway(t, (res, n) => {
    if (n > 1) return success(res);

    res.writeHead(201, {
      'Content-Type': 'application/json',
      'Content-Length': 100,
    });

    res.write('{"id":');

    setTimeout(() => res.destroy(), 30);
  });

  assert.deepEqual(
    await (await g.call()).json(),
    result,
  );

  identical(g.requests, 2);
});

test('recovers after an attempt timeout', async t => {
  const g = await gateway(t, (res, n) => {
    if (n > 1) success(res);
  });

  assert.deepEqual(
    await (await g.call()).json(),
    result,
  );

  identical(g.requests, 2);
});

test('does not retry application errors or 500', async t => {
  const statuses = [
    400, 401, 403, 404, 409,
    415, 422, 429, 500,
  ];

  const g = await gateway(t, (res, n) =>
    unavailable(res, statuses[n - 1]),
  );

  for (const status of statuses) {
    const response = await g.call();

    assert.equal(response.status, status);

    await response.text();
  }

  identical(g.requests, statuses.length);
});

test('does not follow or retry redirects', async t => {
  const g = await gateway(t, res => {
    res.writeHead(302, {
      Location: '/other',
    });

    res.end();
  });

  await assert.rejects(g.call());

  identical(g.requests, 1);
});

test('honors caller cancellation', async t => {
  const g = await gateway(t, res =>
    unavailable(res),
  );

  await assert.rejects(
    g.call(AbortSignal.timeout(150)),
  );

  identical(g.requests, 1);
});

test('persistent outage returns after four attempts', async t => {
  const g = await gateway(t, res =>
    unavailable(res),
  );

  const response = await g.call();

  assert.equal(response.status, 503);

  await response.text();

  identical(g.requests, 4);
});

test('oversized success response is rejected without retry', async t => {
  const g = await gateway(t, res => {
    res.writeHead(201);
    res.end('x'.repeat(65537));
  });

  await assert.rejects(
    g.call(),
    /exceeds/,
  );

  identical(g.requests, 1);
});
