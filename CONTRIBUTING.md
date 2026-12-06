# Contributing to LF Content MCP

Contributions are welcome.

## Development

Requires Node.js 22 or later.

    npm ci --ignore-scripts
    npm test
    npm audit --audit-level=high

## Pull requests

- Keep changes small and focused.
- Include tests for behavioral changes.
- Explain security and compatibility implications.
- Do not include production configuration or credentials.
- Do not introduce customer data into fixtures or tests.
- Dependency changes must be justified.
- Changes to CI, authorization and transport security
  require explicit maintainer review.
- All required CI checks must pass before merge.

## Developer Certificate of Origin

Contributions are submitted under Apache-2.0.

Every contribution commit must include a DCO sign-off.

See https://developercertificate.org/

Sign commits using:

    git commit -s -m "Description of the change"

A sign-off certifies that the contributor has the right
to submit the contribution.

## Security

Report vulnerabilities privately as described in SECURITY.md.

Public CI must never receive production credentials or
execute on production infrastructure.

## Deployment

Merging a pull request does not authorize deployment.

Production deployments are separately approved and use
explicitly reviewed commit identifiers.

## Dependency maintenance

Dependabot proposes dependency updates but does not
authorize merges or deployments.

- Prioritize security updates.
- Review dependency and lockfile changes.
- Review GitHub Actions updates and verify full commit SHAs.
- Plan major TypeScript and Node.js type upgrades separately.
- Do not bypass required checks for automated contributors.
- Maintainers may adopt reviewed bot changes in their own
  DCO-signed commits, referencing the original pull request.
- All production deployments require separate authorization.
