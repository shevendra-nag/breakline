<div align="center">

# Breakline

**Every release accounted for. Every incident understood.**

A self-hosted deployment, monitoring and incident-investigation workspace built with **Rust, React and PostgreSQL**. Track releases, detect outages and error spikes, connect signals with recent deployments, coordinate investigations and optionally deliver alerts — without a hosted monitoring account.

[![CI](https://github.com/shevendra-nag/breakline/actions/workflows/ci.yml/badge.svg)](https://github.com/shevendra-nag/breakline/actions/workflows/ci.yml)
![Rust](https://img.shields.io/badge/API-Rust%20%7C%20Axum-24344b)
![React](https://img.shields.io/badge/Web-React%20%7C%20TypeScript-4565cb)
![PostgreSQL](https://img.shields.io/badge/Data-PostgreSQL-326690)
![Docker](https://img.shields.io/badge/Deploy-Docker-1687ad)

</div>

---

## What Breakline does

Breakline brings releases, health checks and incident response into one workspace. Record production changes, run periodic HTTPS probes, ingest CI events and request metrics, then open evidence-backed incidents when something fails. Team members can acknowledge, comment on and resolve incidents in a shared timeline. Changes appear through authenticated server-sent events.

### Features

| Capability | What you can do |
| --- | --- |
| **Projects & environments** | Manage applications with production, staging and custom environments |
| **Deployment history** | Record releases, version, commit, branch and lifecycle status |
| **Health monitoring** | Probe public HTTPS endpoints every 1–60 minutes and record checks |
| **Availability history** | Inspect response times, last HTTP status, failures and 24-hour uptime |
| **CI deployment ingestion** | Upsert pipeline deployments with idempotent delivery IDs |
| **API telemetry** | Ingest request samples and see request volume, 5xx errors, average and p95 latency |
| **Live workspace updates** | Refresh dashboards through same-origin SSE with a polling fallback |
| **Scoped API tokens** | Generate project-specific bearer tokens and revoke them individually |
| **Incident intelligence** | Detect health-check failures, failed deployments and API 5xx spikes |
| **Release correlation** | Attach a recent successful deployment candidate and compare 15-minute pre/post windows |
| **Investigation timeline** | Acknowledge, comment, resolve and automatically close recovered monitor incidents |
| **Alerting** | Optional email (Resend), Discord and signed HTTPS webhooks through a durable retry queue |
| **Per-project policies** | Adjust incident thresholds and notification preferences as an administrator |
| **Team access** | Owner, admin, operator and read-only viewer roles |
| **Reliability analytics** | 7/30/90-day incident trends, MTTA/MTTR, release success, probe uptime, per-project impact and CSV export |
| **Audit history** | Owner/admin timeline with actors, changes, project filters and pagination |
| **Maintenance silences** | Suppress alerts by project/channel for a scheduled window and explicitly retry failed or suppressed messages |
| **Security controls** | Sign-in throttling, configurable production origin checks, readiness probes and secure-cookie enforcement |
| **Self-hosting** | PostgreSQL migrations, Docker Compose, Nginx reverse proxy and GitHub Actions |

All dashboards derive their values from stored records. There are no fabricated monitoring results or prefilled demonstration credentials.

## Stack

| Layer | Technology |
| --- | --- |
| API | Rust (2021 edition), Axum 0.8, Tokio, SQLx |
| HTTP probes | reqwest (Rustls TLS), Tokio scheduler |
| Incident engine | PostgreSQL partial unique indexes, transactional state changes |
| Alerts | Durable PostgreSQL queue, HMAC-SHA256 webhook signatures, Resend API |
| Database | PostgreSQL 17, versioned SQL migrations |
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS 4 |
| Authentication | Argon2id passwords, hashed session tokens, HTTP-only cookies |
| Streaming | Server-sent events (SSE) |
| Deployment | Docker Compose, Nginx |
| CI | GitHub Actions: Clippy, Rust tests, PostgreSQL API smoke test, frontend build |
| Governance | Append-only audit records, project-specific alert silences and manual notification retry |

## Quick start 🚀

**Requirements:** Docker Engine, Docker Compose and a way to generate secure random values (for example OpenSSL).

1. Clone or extract the repository and open its root directory.
2. Run `cp .env.example .env` (or copy the file manually on Windows).
3. Run `openssl rand -hex 32` **twice** and use the generated values for `POSTGRES_PASSWORD` and `BOOTSTRAP_TOKEN` in `.env`.
4. Set `DATABASE_URL` to the same PostgreSQL credentials using `db` as the host.
5. Start the stack:

```bash
docker compose up -d --build
```

6. Open **http://localhost:3000** and create the first owner using the bootstrap token from `.env`.

The Rust API applies **all four database migrations** automatically. The final migration is additive and preserves existing projects, accounts, releases, monitoring data and ingestion tokens. It adds audit history, sign-in attempt controls and alert silences. Back up the PostgreSQL volume before upgrading. For an existing production installation, read [Deployment guide](docs/DEPLOYMENT.md) before upgrading.

For the local Docker stack, the expected PostgreSQL URL pattern is `postgres://breakline:YOUR_PASSWORD@db:5432/breakline`. Replace `YOUR_PASSWORD` with your actual generated password; URL-encode reserved characters if needed. Never commit `.env`.

### Useful commands

```bash
# View logs
docker compose logs -f api

# Rebuild after pulling updates
docker compose up -d --build

# Stop without deleting the PostgreSQL volume
docker compose down
```

**Do not use** `docker compose down -v` unless you intend to delete the database volume.

## Start monitoring a service

1. Sign in as an owner, admin or operator, and create a project if needed.
2. Open **Monitoring → Health checks → Add monitor**.
3. Select a project and environment, give the check a name and enter its HTTPS health endpoint.
4. Choose `GET` or `HEAD`, an expected HTTP status (default `200`), check frequency and timeout.
5. Save the monitor. The scheduler picks up due checks about every 10 seconds. Check its detail view for recorded uptime and latency.

Monitoring is **public HTTPS only on port 443**. The worker rejects loopback, private, shared, documentation and other reserved IP addresses. It validates DNS answers and pins validated addresses for each request, with redirects and proxy use disabled. This reduces server-side request forgery (SSRF) risks. Internal-network monitoring requires a separate controlled agent and is not implemented in this release.

A check is **up** only when its response status exactly matches the configured expected status. A network error or a different status records a **down** result. Probes record response time up to response headers, not page-render duration.

Health-check results and API samples are retained for **30 days**; deployment ingestion delivery IDs for **90 days**. The API background worker cleans expired records hourly, including stale login-attempt counters. Audit and alert silence history are not automatically purged.

## Connect your CI pipeline 🔌

Create or select a project, then open **Monitoring → Integrations** as an owner or admin. Issue a token and copy it immediately—Breakline only shows its full value once. Store it as a CI/CD secret (for example `BREAKLINE_TOKEN`). Tokens authenticate only ingestion endpoints and are restricted to the project that issued them.

### Report a deployment

Set `BREAKLINE_URL` to the base URL of your Breakline instance and `BREAKLINE_TOKEN` to your project token before running these examples.

```bash
curl --fail-with-body --request POST "$BREAKLINE_URL/api/v1/ingest/deployments" \
  --header "Authorization: Bearer $BREAKLINE_TOKEN" \
  --header 'Content-Type: application/json' \
  --data '{
    "delivery_id": "ci-run-103-started",
    "external_id": "ci-run-103",
    "environment": "production",
    "version": "v1.3.0",
    "status": "running",
    "commit_sha": "8c4c31f",
    "branch": "main",
    "description": "Release from CI pipeline"
  }'
```

Send a second event for the same `external_id` with a **new** `delivery_id` and a terminal status:

```bash
curl --fail-with-body --request POST "$BREAKLINE_URL/api/v1/ingest/deployments" \
  --header "Authorization: Bearer $BREAKLINE_TOKEN" \
  --header 'Content-Type: application/json' \
  --data '{
    "delivery_id": "ci-run-103-succeeded",
    "external_id": "ci-run-103",
    "environment": "production",
    "version": "v1.3.0",
    "status": "succeeded"
  }'
```

`delivery_id` deduplicates retries, and `external_id` identifies one deployment through its lifecycle. Supported statuses are `pending`, `running`, `succeeded`, `failed` and `cancelled`. Terminal releases cannot transition again. The environment must already exist in the selected project, and the version/environment cannot change for the same external deployment.

### Report API request metrics

Instrument your application or gateway to send samples in batches of **1–100**. This is a push API; Breakline does not automatically intercept or instrument external services.

```bash
curl --fail-with-body --request POST "$BREAKLINE_URL/api/v1/ingest/metrics" \
  --header "Authorization: Bearer $BREAKLINE_TOKEN" \
  --header 'Content-Type: application/json' \
  --data '{
    "environment": "production",
    "samples": [
      {"route": "/api/orders/:id", "method": "GET", "status_code": 200, "latency_ms": 72},
      {"route": "/api/orders/:id", "method": "GET", "status_code": 503, "latency_ms": 410}
    ]
  }'
```

Use **normalized route templates** (`/api/orders/:id`), not URLs with customer identifiers or query parameters. Request failures are counted when `status_code >= 500`; percentile statistics use ingested response times. The API timestamps samples when received, and rejects invalid batches.

### Token safety

- Create separate tokens for separate deployment pipelines, and revoke unused credentials.
- Never place ingestion tokens in your frontend bundle, tracked `.env` files, issue reports or logs.
- Use HTTPS for remote ingestion so the bearer token is encrypted in transit.
- This release has bounded payload sizes and input validation, but it does not yet include a full per-token throughput quota or long-term audit policies.

## Respond to incidents 🚨

Open **Incidents** in the sidebar. The default view shows open and acknowledged incidents; use the filters to inspect history for a specific project. Select an incident to see its detection signal, related release evidence (when available), and an ordered investigation timeline.

**Automatic incident triggers:**

| Source | Trigger | Recovery |
| --- | --- | --- |
| Monitor | 3 consecutive failed checks by default (2–10 configurable) | Automatically resolves on the first successful check |
| Deployment | A release reaches `failed` through the dashboard or CI ingest API | Resolved manually after investigation |
| API telemetry | 5-minute HTTP 5xx rate ≥15%, with at least 30 samples (both configurable) | Resolved manually after investigation |

When an incident opens, the database prevents duplicate active incidents for the same monitor, deployment or environment-level API error spike. After a manual resolution, a *new* deployment failure must occur to create another deployment incident; a monitor must cross its failure threshold again. A metrics incident cannot open again within 15 minutes of its previous detection, even after manual resolution. It can reopen after that cooldown if error rates remain high. Consider addressing the underlying error before closing a metrics incident.

Operators, administrators and owners can **acknowledge**, **resolve** and add **plain-text investigation notes**. Viewers may inspect details but cannot modify them. Each action is timestamped; status transitions reject duplicate acknowledgements and resolutions. The API does not delete incident history when an incident is resolved.

### Release regression assessment

When an outage or API error-spike incident opens, Breakline associates the most recent successful deployment **in the same environment** within the previous **two hours**, if one exists. The incident view compares HTTP telemetry from the **15 minutes before and after** that deployment's completion:

- P95 response time and HTTP 5xx error rate
- Number of observed request samples in each window
- An `elevated`, `no_clear_regression` or `insufficient_data` assessment

At least **20 samples in each window** are required for an assessment. A relative P95 increase of at least 50% or an absolute error-rate increase of at least 5 percentage points is considered *elevated*. The association is deliberately **correlational, not causal**. The data is based on application-provided request metrics, not distributed tracing. Sparse data, asynchronous jobs and deployment overlap can limit accuracy.

### Configure alerts (opt-in)

Alert destinations are defined **only on the API server**, through `.env` or secret management. Never put outbound webhook secrets, Resend keys or Discord webhook URLs in the frontend.

```dotenv
# Signed generic webhook (both required)
BREAKLINE_ALERT_WEBHOOK_URL=https://alerts.example.com/receiver
BREAKLINE_ALERT_SIGNING_SECRET=use-a-random-secret-of-at-least-32-characters

# Discord (optional)
BREAKLINE_DISCORD_WEBHOOK_URL=

# Resend (optional; plain email addresses, no display names)
RESEND_API_KEY=
RESEND_FROM_EMAIL=
BREAKLINE_ALERT_EMAIL_TO=
```

The shown webhook URL and signing secret are explanatory examples. Replace them with your own credentials, or leave the variables blank to disable that channel. Generate the signing secret using `openssl rand -hex 32`. For Discord, provide the full channel webhook URL under `https://discord.com/api/webhooks/`. For email, verify your sender domain in Resend and use a verified `RESEND_FROM_EMAIL` address.

After editing `.env`, restart/recreate the API container:

```bash
docker compose up -d --force-recreate api
```

Events are queued when an incident is **opened** or **resolved**, provided the channel is configured and that project's notification preference is enabled. Alerts are delivered asynchronously, retried up to **5 times** with exponential-like backoff, and visible under **Incidents → Alert deliveries** and **Governance → Alert controls** (owner/admin only). There is no sample email or fake delivery in the repository. Provider credentials are never exposed by the API.

The custom webhook receives JSON with the `event` (`incident.opened` / `incident.resolved`), incident ID, project, environment, source, severity, title and message. Verify the header `X-Breakline-Signature: sha256=<digest>` using **HMAC-SHA256 of the exact request body** and `BREAKLINE_ALERT_SIGNING_SECRET`; compare digests in constant time. Webhook deliveries use public HTTPS port 443 with pinned DNS, no redirects or proxy. URL query strings and private destinations are rejected, and Discord URLs must use the supported Discord webhook hostname/path.

> **Operational note:** Notifications require working external provider credentials and outbound public HTTPS. These integrations have no local live-provider verification. The rules page can disable a channel per project without changing server secrets.

## Analytics & governance 📊

The **Analytics** page reports real values from your stored records. Filter by project and 7, 30 or 90 UTC calendar days. It includes incident counts, average acknowledgement and resolution times, deployment success rate, observed probe uptime, alert delivery outcomes, a daily incident chart, an affected-project ranking and downloadable CSV trend data. Results are observational—not a formal SLA measurement.

Owners and admins can open **Governance** to review the **Audit trail** (actor, action, resource and timestamp), create and end **maintenance alert silences**, and manually retry failed or suppressed notifications. Silences run for 1–168 hours, scoped to one project and one channel or all channels. A silenced notification is marked suppressed, not queued for automatic delivery after the silence ends. Read [Operations](docs/OPERATIONS.md) for the workflow.

For public deployments, set both `COOKIE_SECURE=true` and an exact HTTPS `PUBLIC_ORIGIN` in `.env`; the API requires an HTTPS origin when secure cookies are enabled. Browser requests with conflicting `Origin` values are rejected. Requests are further protected through rate-limited sign-in windows and server-side roles. See [Deployment guide](docs/DEPLOYMENT.md).

## API reference

All paths below have the `/api/v1` prefix.

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/health` | Public liveness |
| `GET` | `/health/ready` | Public database readiness |
| `GET`, `POST` | `/auth/status`, `/auth/setup`, `/auth/login` | First-run/public auth |
| `GET`, `POST` | `/auth/me`, `/auth/logout` | Session |
| `GET`, `POST` | `/projects` | Read / writer |
| `GET`, `PATCH`, `DELETE` | `/projects/{id}` | Read / writer / admin |
| `GET`, `POST` | `/projects/{id}/environments` | Read / writer |
| `GET`, `POST` | `/projects/{id}/deployments` | Read / writer |
| `GET`, `PATCH` | `/deployments`, `/deployments/{id}/status` | Read / writer |
| `GET`, `POST` | `/monitors` | Read / writer |
| `GET` | `/monitors/summary`, `/monitors/{id}/checks` | Session |
| `PATCH`, `DELETE` | `/monitors/{id}` | Writer / admin |
| `POST` | `/monitors/{id}/run` | Writer |
| `GET` | `/performance?hours=24&project_id=...` | Session |
| `GET`, `POST` | `/projects/{id}/ingest-tokens` | Admin |
| `DELETE` | `/projects/{id}/ingest-tokens/{token_id}` | Admin |
| `POST` | `/ingest/deployments`, `/ingest/metrics` | Project bearer token |
| `GET` | `/analytics?days=30&project_id=...` | Session |
| `GET` | `/audit?project_id=...&before_id=...` | Owner/admin |
| `GET`, `POST` | `/alerts/silences` | Owner/admin |
| `POST` | `/alerts/silences/{id}/revoke` | Owner/admin |
| `POST` | `/alerts/deliveries/{id}/retry` | Owner/admin |
| `GET` | `/incidents`, `/incidents/summary` | Session |
| `GET` | `/incidents/{id}` | Session, with timeline + regression evidence |
| `POST` | `/incidents/{id}/acknowledge`, `/incidents/{id}/resolve` | Writer |
| `POST` | `/incidents/{id}/comments` | Writer |
| `GET`, `PUT` | `/projects/{id}/incident-rules` | Session / admin |
| `GET` | `/alerts/channels`, `/alerts/deliveries` | Admin |
| `GET` | `/events` | Session (SSE) |

State-changing browser routes require the `X-Breakline-Client: web` header along with the same-origin session cookie. Ingestion endpoints instead use the project's `Authorization: Bearer ...` header. The SSE stream sends event metadata, not secrets or full database records. The frontend reloads authenticated data on receipt and polls every minute when necessary.

### Role permissions

| Permission | Owner | Admin | Operator | Viewer |
| --- | :---: | :---: | :---: | :---: |
| View releases, monitoring, incidents, analytics | ✓ | ✓ | ✓ | ✓ |
| Acknowledge/resolve incidents, add investigation notes | ✓ | ✓ | ✓ | — |
| Configure incident detection and notification rules | ✓ | ✓ | — | — |
| Read alert delivery history / configured-channel status | ✓ | ✓ | — | — |
| Create projects, deployments and monitors | ✓ | ✓ | ✓ | — |
| Pause, resume, manually queue health checks | ✓ | ✓ | ✓ | — |
| Delete monitors or projects | ✓ | ✓ | — | — |
| Issue/revoke ingestion tokens | ✓ | ✓ | — | — |
| Create user accounts | ✓ | ✓ | — | — |
| Create admin accounts | ✓ | — | — | — |

All authenticated users currently belong to one shared workspace. Multi-organization isolation is not implemented.

## Architecture

```mermaid
flowchart LR
    Browser[React dashboard] --> Nginx[Nginx reverse proxy]
    Nginx --> API[Rust Axum API]
    API --> DB[(PostgreSQL)]
    Worker[Tokio probe scheduler] --> DB
    Worker --> Target[Public HTTPS targets]
    Worker --> Incidents[Incident detector]
    API --> Incidents
    Incidents --> DB
    Notifications[Alert retry worker] --> DB
    Notifications --> Provider[Resend / Discord / HTTPS webhook]
    Pipeline[CI pipeline or app] --> API
    API -. SSE updates .-> Browser
```

The scheduler claims due checks using PostgreSQL row locks and timed leases, so competing API instances do not run the same due check simultaneously. SSE event broadcasts are **local to each API process** in this release: a single API instance is the recommended deployment for live updates. Polling ensures eventual refresh if a stream is interrupted. Multi-instance fan-out can be added later using PostgreSQL `LISTEN/NOTIFY` or a message broker.

### Source layout

```text
breakline/
├── .github/workflows/ci.yml
├── apps/
│   ├── api/
│   │   ├── migrations/           # Versioned PostgreSQL schema
│   │   ├── src/
│   │   │   ├── handlers/         # Auth, deployments, monitoring, analytics, governance
│   │   │   ├── audit.rs          # Append-only administrative audit entries
│   │   │   ├── auth.rs
│   │   │   ├── monitor_url.rs     # Public endpoint validation and HTTP checks
│   │   │   ├── incident_engine.rs # Idempotent detection and lifecycle transitions
│   │   │   ├── alerting.rs       # Durable queue, HTTPS delivery, HMAC signing
│   │   │   ├── worker.rs         # Database-leased probe scheduler
│   │   │   └── main.rs
│   │   ├── tests/                # PostgreSQL-backed API smoke test
│   │   ├── Cargo.toml
│   │   └── Dockerfile
│   └── web/
│       ├── src/
│       │   ├── components/
│       │   ├── pages/MonitoringPage.tsx
│       │   ├── pages/IncidentsPage.tsx
│       │   ├── pages/AnalyticsPage.tsx
│       │   ├── pages/GovernancePage.tsx
│       │   ├── lib/
│       │   └── App.tsx
│       ├── package.json
│       └── Dockerfile
├── deploy/nginx/default.conf
├── docs/DEPLOYMENT.md
├── docs/OPERATIONS.md
├── SECURITY.md
├── compose.yaml
├── .env.example
├── .dockerignore
├── .gitignore
└── README.md
```

The repository deliberately excludes `node_modules`, Rust `target/`, build output, private credentials, logs, runtime database volumes, IDE files and caches. Test source code and GitHub CI configuration are kept because they protect deployability.

## Local development and tests

For local development, install **Rust stable**, **Node.js 22+**, and PostgreSQL 17. Set `DATABASE_URL` and `BOOTSTRAP_TOKEN` before starting the API:

```bash
# Terminal 1: Rust API
cd apps/api
cargo run
```

```bash
# Terminal 2: React frontend
cd apps/web
npm install
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` to `localhost:8080`.

```bash
cd apps/api && cargo test
cd ../web && npm run build
```

GitHub Actions additionally launches PostgreSQL and runs the API smoke test with `TEST_DATABASE_URL`. Locally, the integration test skips unless that variable points to a **disposable** PostgreSQL database. It verifies authentication, public-target restrictions, ingestion idempotency, telemetry queries, credential revocation, incident creation, rule validation, role boundaries, timeline updates, and idempotent status transitions.

## Security and deployment notes

- Put the app behind an HTTPS reverse proxy for public access, set `COOKIE_SECURE=true` **and** `PUBLIC_ORIGIN=https://your-domain`, and restrict direct access to the API and PostgreSQL ports.
- Keep random secrets in `.env` or your secrets manager. Back up the PostgreSQL volume before upgrading or deploying new migrations.
- Passwords use Argon2id. Browser sessions are revocable HTTP-only cookies with `SameSite=Strict`.
- The provided Compose setup binds the web and database ports to loopback; it does not configure publicly trusted TLS certificates for you.
- Alert destinations are opt-in and configured only through server environment variables. Do not store tokens in the frontend; verify HMAC signatures at your receiving webhook.
- API error-rate incidents currently require **manual resolution**. HTTP monitoring incidents automatically resolve on a passing check. Alert delivery uses bounded retries, but delivery is not guaranteed when providers are unavailable.
- Incident history and delivery results are retained until their projects are deleted; plan storage and your retention policy accordingly. Probe and request-metric data are retained for 30 days.
- Breakline does not provide distributed traces, full alert routing/escalation, automatic application instrumentation, password recovery, configurable retention or independently audited production security. Sign-in throttling is per-email, not a complete anti-abuse system.
- Real Rust compilation, database integration, container runtime and browser checks should be confirmed in your own CI/deployment environment before internet-facing use.

## Documentation

- [Deployment and upgrades](docs/DEPLOYMENT.md) — compose setup, HTTPS, backup/restore, upgrade checklist.
- [Operations](docs/OPERATIONS.md) — incident response, governance, metric definitions and recovery.
- [Security policy](SECURITY.md) — responsible reporting and public-hosting checklist.

## Maintainer

Built by [Shevendra Nag](https://github.com/shevendra-nag). Issues and contributions are welcome; include reproducible steps and sanitized diagnostics, never access tokens or customer data.

---

<div align="center"><sub>Breakline · Open-source deployment and incident intelligence, built for clarity.</sub></div>
