# Security Policy

## Reporting a vulnerability

Please use GitHub private vulnerability reporting.

Do not disclose credentials, customer information,
production configuration or exploit details in public issues.

## Security model

- External contributions are treated as untrusted code.
- CI runs without production credentials.
- Production deployment is separate from public CI.
- Dependencies and GitHub Actions are pinned.
- Dependency updates require maintainer review.
- Production releases use explicitly approved commits.
- The MCP server never accesses the production database directly.
- Publication remains a human-controlled CMS operation.
