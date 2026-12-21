# LF Content MCP

A minimal, security-focused Model Context Protocol server
for AI-assisted editorial content ingestion.

## Features

- Dynamic CMS capability discovery.
- Editorial context discovery.
- Draft validation without persistence.
- Draft-only article creation with editorial metadata
  and structured bibliographic sources.
- Human-controlled editorial review and publication.
- Official MCP SDK and Zod validation.
- Stdio and Streamable HTTP transports.
- Bounded retries for transient gateway failures.
- No direct database access.
- No automatic publication.

## Architecture

    MCP client
        |
    LF Content MCP
        |
    Local HTTP gateway adapter
        |
    Editorial CMS gateway
        |
    Content database

The MCP server is independent of the CMS implementation.
The gateway is responsible for authorization, persistence,
audit logging and durable idempotency.

## Installation

Requires Node.js 22 or later.

    npm ci
    npm run build
    npm test

## Configuration

Copy the example configuration:

    cp .env.example .env
    chmod 600 .env

Configure the following environment variables:

| Variable | Purpose |
| --- | --- |
| LF_CONTENT_API_URL | Loopback URL of the editorial gateway |
| LF_CONTENT_API_TOKEN | Gateway bearer credential |
| MCP_HTTP_TOKEN | Independent HTTP transport credential |
| MCP_HTTP_PORT | HTTP listener port, defaults to 33181 |

Gateway URLs must use HTTP on a loopback address.
Remote gateways require a separately secured local relay.

HTTP transport requires a 64-character lowercase
hexadecimal token.

Generate an independent HTTP token using:

    openssl rand -hex 32

Never commit actual credentials or infrastructure configuration.

## Running with stdio

    node --env-file=.env dist/index.js

## Running with Streamable HTTP

    node --env-file=.env dist/httpIndex.js

The HTTP transport listens on loopback only.

Default MCP endpoint:

    http://127.0.0.1:33181/mcp

The transport validates authorization, Host and Origin.

## MCP tools

| Tool | Purpose |
| --- | --- |
| content_capabilities_get | Discover the current CMS contract and editor capabilities |
| content_context_get | Discover available authors, categories, services and editorial guidance |
| content_draft_validate | Validate a draft without persisting it |
| content_draft_create | Persist an unpublished article draft |

### Recommended workflow

1. Discover the current CMS capabilities.
2. Retrieve the current editorial context.
3. Prepare the article using the supported Markdown format.
4. Validate the complete draft.
5. Submit the same validated payload for draft creation.

Validation does not certify factual accuracy, source
authenticity or successful browser rendering.

### Draft input

Required fields:

- title
- lead
- body_markdown

Optional fields:

- seo_title
- seo_description
- tags
- author_id
- category_id
- related_service_slugs
- editorial_notes
- planned_publish_at
- legal_as_of
- next_review_at
- sources

Bibliographic sources support structured provenance,
publication dates, effective dates and citation locators.

The gateway owns the editorial contract and validates
catalog selections. Source URLs are not automatically fetched.

Successful creation response:

    {
      "id": "draft-record-id",
      "status": "draft",
      "published": false
    }

The server cannot retrieve existing articles, modify them,
delete them or publish them. Selecting a catalog author
does not override the authenticated integration actor.

## Gateway contract

The configured loopback gateway URL points to the draft
creation endpoint.

The adapter uses the following sibling endpoints:

- GET capabilities
- GET context
- POST validate
- POST drafts

All requests require gateway bearer authorization.

The gateway owns authorization, validation, editorial
policy, persistence, audit logging and durable idempotency.

Compatible changes to the dynamic editor capability
catalog do not require a new MCP release.

Changes to the static tool input schema or incompatible
gateway contract changes require coordinated releases.

Repeated identical creation requests must be safe.

## Reliability

Transient transport failures and HTTP 502, 503 and 504
responses are retried with bounded backoff.

Retries preserve the original payload.
Application errors and redirects are not retried.

A persistent outage may still cause a tool failure.

## Security

This server is intended for public editorial material.
Customer records, credentials and confidential information
are outside its permitted editorial scope.

Do not expose the HTTP listener directly to the internet.
Use an authenticated and appropriately secured transport.

The CMS gateway must independently enforce authorization,
validation and publication restrictions.

## Testing

    npm test

The test suite uses local mock gateways and does not
require access to a production CMS or database.

## Project scope

This project implements editorial content ingestion.
It is not an autonomous editorial agent, research agent
or content distribution system.

Human editorial approval remains mandatory.

## License

Apache License 2.0.

Copyright 2026 Lhotse Finance.

See LICENSE and NOTICE for details.
See CONTRIBUTING.md for contribution requirements.

## HTML widget import

Use LF_CONTENT_WIDGET_IMPORT=1 on both the loopback gateway and the MCP server after media readiness checks. LF_CONTENT_ASSET_IMPORT=1 is also required here. Use a numeric loopback URL ending in /drafts. The content_widget_upload tool accepts approved self-contained HTML attachments only. It never publishes. Follow the widget instructions returned by content_capabilities_get.
