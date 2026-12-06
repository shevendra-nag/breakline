# Security policy

Breakline is self-hosted software. Operators are responsible for securing their servers, TLS termination, credentials, database backups, external integrations and host networking.

## Reporting vulnerabilities

Please avoid publishing credentials, exploit payloads against other users' instances or private information in public issues. Contact the repository maintainer privately through a GitHub security advisory when the repository has private advisory reporting enabled. Otherwise, request a private reporting channel without disclosing sensitive details publicly.

## Production checklist

- [ ] Serve the web application only over trusted HTTPS; set `COOKIE_SECURE=true` and exact `PUBLIC_ORIGIN`.
- [ ] Use independent random secrets for PostgreSQL, first-run setup, webhook signing and provider integrations.
- [ ] Keep PostgreSQL and the Rust API private; expose only the TLS gateway.
- [ ] Restrict who receives owner/admin accounts and rotate project ingestion tokens regularly.
- [ ] Run the CI suite (Rust/SQLx integration tests and TypeScript build) and inspect third-party dependencies.
- [ ] Configure encrypted, off-host backups and test recovery.
- [ ] Monitor the instance's capacity and logs. Alert notifications are optional; external providers can fail.
- [ ] Review maintenance silences and failed/suppressed alert delivery outcomes regularly.
- [ ] Maintain a retention and access policy for incident/audit information.

Current controls include Argon2id password hashes, revocable HTTP-only sessions, origin checks (when configured), sign-in rate limits, role-based permissions, bounded request payloads, restricted public HTTPS monitoring targets, and signed outbound webhooks.

The existence of these controls does **not** mean Breakline has undergone an independent penetration test or formal security certification.
