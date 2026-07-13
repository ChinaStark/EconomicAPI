# EcommerceAPI - Architecture Overview

## 1. Project Overview

EcommerceAPI is a microservices-based e-commerce backend written in Go (Go 1.23) with a Python recommender service. It uses GraphQL as the single external API gateway, gRPC for inter-service communication, Kafka for async events, and PostgreSQL + Elasticsearch for persistence.

### Services

| Service | Language | Transport | Storage | Role |
|---------|----------|-----------|---------|------|
| graphql | Go | HTTP :8080 | - | API gateway (Gin + gqlgen) |
| account | Go | gRPC :8080 | PostgreSQL | User registration, login, JWT |
| product | Go | gRPC :8080 | Elasticsearch | Product CRUD, search |
| order | Go | gRPC :8080 | PostgreSQL | Order creation, management |
| payment | Go | gRPC :8080 + HTTP :8081 | PostgreSQL | Dodo Payments integration, webhooks |
| recommender | Python 3.11 | gRPC :50051 | PostgreSQL | SVD collaborative filtering (scikit-surprise) |

Infrastructure: Kafka (KRaft mode, single broker), PostgreSQL 14/15, Elasticsearch OSS 6.2.4.

### Request Flow

External clients hit `POST /graphql` on the GraphQL gateway. The gateway authenticates via JWT cookie, then calls downstream gRPC services. Payment webhooks arrive directly at `POST /webhook/payment` on the payment service. Product create/update/delete and order events are published to Kafka; the recommender-sync consumer replicates data into its own Postgres for offline recommendation training.

### Module

Go module: `github.com/rasadov/EcommerceAPI`. All Go packages import from this root.

---

## 2. Development Boundaries

- When working on frontend code (separate frontend project/repository), **do not modify any backend code** in this repository. This repository is the backend only; frontend code lives elsewhere. Communicate any needed API changes rather than modifying backend files from a frontend task context.

---

## 3. Build & Commands

There is no Makefile or task runner. The project is built and run exclusively via Docker Compose.

```bash
# Build the shared base image
docker compose build base

# Build and start all services (databases + kafka + app services)
docker compose up -d --build

# View logs
docker compose logs -f

# Stop everything
docker compose down
```

### Running Tests

Unit tests use in-memory SQLite (CGO required) and do not need Docker:

```bash
# Unit tests only (excludes e2e)
CGO_ENABLED=1 go test -race -count=1 $(go list ./... | grep -v '/tests/e2e$')

# E2E tests (requires full stack running via docker compose)
go test ./tests/e2e/...
```

CI (`.github/workflows/tests.yml`) runs unit tests on `ubuntu-latest` with Go 1.23.4, `gcc` installed, `CGO_ENABLED=1`. E2E tests are excluded from CI.

### Regenerating Code

- **gqlgen (GraphQL)**: After modifying `graphql/schema.graphql`, run `go run github.com/99designs/gqlgen generate` from the `graphql/` directory (config at `graphql/generated/gqlgen.yml`).
- **Protobuf**: Proto files are in `<service>/proto/<service>.proto`. Generated Go code is committed in `<service>/proto/pb/`. Regenerate with `protoc` using the standard gRPC Go plugin when protos change.

### Entry Points

Each Go service follows `<service>/cmd/<service>/main.go`. The recommender has two Python entry points: `recommender/app/entry/main.py` (gRPC server) and `recommender/app/entry/sync.py` (Kafka consumer for data sync).

---

## 4. Code Style & Conventions


### Go Service Structure

Every Go service follows this consistent layout:

```
<service>/
  cmd/<service>/main.go      # Wiring: DB connect, DI, server start
  config/config.go           # Package-level vars from os.Getenv() in init()
  internal/
    service.go               # Service interface + business logic
    repository.go            # Repository interface + DB implementation
    server.go                # gRPC server (implements proto service)
  models/                    # Domain structs (GORM/JSON tags)
  proto/<service>.proto      # Protobuf definition
  proto/pb/                  # Generated .pb.go code (committed)
  client/client.go           # gRPC client for other services to import
```

Payment deviates with extra files: `internal/grpc.go` (gRPC handlers), `internal/webhook.go` (HTTP webhook), `internal/sdk.go` (Dodo Payments wrapper), `internal/consumer.go` (Kafka consumer), `dto/` (webhook/event DTOs).

### Dependency Injection

- No DI framework. `main.go` creates concrete implementations and passes them to constructors.
- Interfaces are defined in the **consumer** package (e.g., `Service` in `internal/service.go`, `Repository` in `internal/repository.go`).
- gRPC clients for downstream services are created in the server's `ListenGRPC` function.

### Resolver Pattern (GraphQL)

- `graphql/graph/graph.go` holds a `Server` struct with all 5 gRPC clients.
- Resolver methods use `context.WithTimeout(ctx, 3*time.Second)` (10s for payment).
- Field resolvers: `Account.orders` is a field-level resolver (configured in gqlgen.yml); other fields resolve directly.

### gRPC Conventions

- All inter-service gRPC uses **insecure credentials** (no TLS, `insecure.NewCredentials()`).
- gRPC reflection is enabled on all services (useful for grpcurl).
- Clients live in `<service>/client/client.go`, using standard gRPC dial.

### Kafka

- Shared producer/consumer helpers in `pkg/kafka/`.
- Producers: Product (`product_events`, `interaction_events`), Order (`interaction_events`).
- Consumers: Payment (`product_events` to sync products to Dodo), Recommender-sync (both topics).
- Async producers (fire-and-forget); nil producer is safe (log and skip).
- Topics: auto-created; consumers start at newest offset.

### Python Recommender

- Uses SQLAlchemy ORM, `python-dotenv` for config.
- Models in `app/db/models.py`, tables auto-created on startup.
- Singleton SVD recommender with `n_factors=50`; ratings: purchase=3.0, other=1.0.
- gRPC server uses `ThreadPoolExecutor(max_workers=10)`.

### Generated Code

- `graphql/generated/generated.go`, `graphql/generated/models_gen.go` — gqlgen output
- `<service>/proto/pb/*.pb.go`, `<service>/proto/pb/*_grpc.pb.go` — protoc output
- These are committed to the repo and should not be hand-edited.

---

## 5. Testing

### Framework

- Standard `testing` package + `github.com/stretchr/testify` (`assert`, `require`, `mock`).
- No BDD frameworks.

### Unit Test Location & Pattern

- Tests live in `<service>/tests/` (separate from `internal/`), package `tests`.
- Two test files per service: `service_test.go` (business logic with mock repos) and `repository_test.go` (DB layer).
- Mocks are hand-written using `testify/mock` (no mockgen).
- Repository tests use **in-memory SQLite** (`github.com/glebarez/sqlite`, `sql.Open(":memory:")`), requiring `CGO_ENABLED=1` and `gcc`.
- Each test calls `setupTestDB(t)` (opens SQLite + AutoMigrate) and `setupTestRepository(t)`.

### Known Test Gaps

- Product service has no repository tests (Elasticsearch dependency).
- `order/tests/repository_test.go`: `TestRepository_GetOrdersForAccount` is skipped (PostgreSQL-specific SQL `money::money::numeric::float8` cast not supported by SQLite).
- `payment/tests/repository_test.go`: two tests skipped (require PostgreSQL).
- Recommender (Python) has `tests/__init__.py` but no actual test files.

### E2E Tests

- Location: `tests/e2e/`, package `main`.
- Hit the live GraphQL endpoint at `http://localhost:8080/graphql` via HTTP.
- `helpers.go` provides `waitForStack()` (10-min poll) and `postGraphQL()` with cookie-based auth.
- Payment e2e steps are skipped unless `DODO_API_KEY` env var is set.
- Test flow: register -> login -> createProduct -> createOrder -> queryAccounts -> queryProducts -> updateProduct -> (payment if configured) -> deleteProduct.

### Running Benchmarks

Benchmark functions exist alongside repository tests (e.g., `setupBenchmarkDB`, `BenchmarkRepository_*`). Run with `go test -bench=. ./<service>/tests/`.

---

## 6. Security

### Authentication

- JWT (HS256) issued on register/login, stored as HttpOnly cookie named `token`.
- Cookie: HttpOnly=true, Secure=false, MaxAge=3600s, SameSite not explicitly set.
- JWT TTL: 24 hours (note: cookie expires in 1h while token is valid 24h).
- Auth middleware (`pkg/middleware/auth.go`) is permissive: missing/invalid token sets empty userID and continues; resolvers enforce auth individually.
- Auth enforcement in resolvers: `createProduct`, `updateProduct`, `deleteProduct`, `createOrder`, and `product(byAccountId:true)` require auth via `auth.GetUserIdInt(ctx, true)`.

### Passwords

- bcrypt with `DefaultCost` (cost factor 10) in `pkg/crypt/hash.go`.
- Passwords never leave the account service; hashes stored in PostgreSQL.

### Known Issues

- **Webhook signature verification bug**: `payment/internal/sdk.go` passes the webhook secret itself as the HMAC payload instead of the request body, so signatures are not verified against actual payload content.
- **Missing env vars**: `SECRET_KEY` and `ISSUER` are read by account and graphql config but not set in `docker-compose.yaml`, resulting in empty-string signing keys unless provided externally.
- **gRPC has no TLS or auth**: All inter-service communication is plaintext with no service-to-service authentication.
- **No CORS middleware**: Browser cross-origin requests will be blocked.
- **No rate limiting** on any endpoint.
- **GraphQL playground exposed** at `/playground` in all environments.
- **Webhook HTTP server** uses bare `http.ServeMux` with no logging/recovery/rate limiting middleware.
- **Database passwords hardcoded** in docker-compose.yaml (`123456`).

### Payment Webhook Security

- Signature header: `webhook-signature`, HMAC-SHA256.
- Non-POST methods return 405.
- Signature comparison uses `hmac.Equal` (constant-time) — but see bug above.

---

## 7. Configuration

### Pattern

All Go services use package-level variables in `<service>/config/config.go`, populated from `os.Getenv()` in `init()`. No config files, no validation, no defaults except where noted. The Python recommender uses `python-dotenv`.

### Required Environment Variables by Service

| Variable | Services | Description |
|----------|----------|-------------|
| `DATABASE_URL` | account, product, order, payment, recommender | DB/ES connection string |
| `KAFKA_BOOTSTRAP_SERVERS` | product, order, payment, recommender | Kafka broker address |
| `ACCOUNT_SERVICE_URL` | order, graphql | Account gRPC address |
| `PRODUCT_SERVICE_URL` | order, graphql | Product gRPC address |
| `ORDER_SERVICE_URL` | payment, graphql | Order gRPC address |
| `PAYMENT_SERVICE_URL` | graphql | Payment gRPC address |
| `RECOMMENDER_SERVICE_URL` | graphql | Recommender gRPC address |
| `SECRET_KEY` | account, graphql | JWT signing key (NOT set in docker-compose) |
| `ISSUER` | account, graphql | JWT issuer claim (NOT set in docker-compose) |
| `DODO_API_KEY` | payment | Dodo Payments API key |
| `DODO_WEBHOOK_SECRET` | payment | Webhook HMAC secret (NOT set in docker-compose) |
| `DODO_CHECKOUT_URL` | payment | Dodo checkout URL (NOT set in docker-compose) |
| `DODO_TEST_MODE` | payment | `true`/`false`, defaults `false` |
| `PRODUCT_EVENTS_TOPIC` | payment | Kafka topic, defaults `product_events` |
| `PRODUCT_API` | recommender | Product API URL (NOT set in docker-compose) |

### Cross-Package Config Dependency

`pkg/auth/jwt.go` imports `account/config` directly to read `SecretKey` and `Issuer`. This means the auth package is coupled to the account service's config; both services must set `SECRET_KEY` and `ISSUER` to the same value.

### Database Connections

- PostgreSQL DSN format: `postgres://user:pass@host/db?sslmode=disable` (recommender uses `postgresql://` for SQLAlchemy).
- Elasticsearch URL format: `http://host:9200`, client uses `elastic.SetSniff(false)`, index `"catalog"`, doc type `"product"`.
- Connection retry at startup: `github.com/tinrab/retry` with `retry.ForeverSleep(2*time.Second, ...)`.
- Auto-migration (`db.AutoMigrate(...)`) at startup; no separate migration files.

### Port Map

| Service | Port | Protocol |
|---------|------|----------|
| graphql | 8080 | HTTP (host-exposed) |
| account | 8080 | gRPC (internal) |
| product | 8080 | gRPC (internal) |
| order | 8080 | gRPC (internal) |
| payment | 8080/8081 | gRPC/HTTP webhook (internal) |
| recommender | 50051 | gRPC (internal) |
| kafka | 9092/9093 | Kafka protocol (host-exposed) |
| postgres | 5432 | Internal |
| elasticsearch | 9200 | Internal |

### Docker Compose

- All app services use `restart: on-failure`.
- Infrastructure services (DBs, Kafka) use `restart: unless-stopped`.
- Only `graphql` (8080) and `kafka` (9092) publish ports to the host.
- `DODO_API_KEY` and `DODO_TEST_MODE` are interpolated from host environment (`${DODO_API_KEY:-}`); everything else is hardcoded in docker-compose.yaml.
- No `.env.example` file exists; `.env` is gitignored.
