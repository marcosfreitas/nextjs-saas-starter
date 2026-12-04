---
paths:
  - "src/**/*.{ts,tsx}"
---

# Architecture — Next.js SaaS Starter

## Layer overview

```
src/
├── config/         Static configuration — env vars, constants, prompt templates
├── core/           Domain — entities, contracts, domain services (pure, no framework)
├── infrastructure/ Concrete implementations of core contracts — DB, LLM, email, billing
├── features/       React UI layer — components and hooks per feature (no business logic)
├── shared/         Cross-cutting — UI primitives, errors, utils
└── app/            Next.js App Router — pages and thin API route handlers
```

**Dependency rule:**
`app/` → `features/` → `core/`; `infrastructure/` implements `core/` contracts; `shared/` used by all layers except `core/`, with one exception: `core/` imports the error types from `@/shared/errors`, because a use case has to say how it failed in the same vocabulary the route answers with. Nothing else from `shared/` enters `core/`.

---

## `core/`

Pure business logic. **No framework imports, no Supabase, no Next.js, no HTTP.** Testable in isolation.

```
core/
├── {domain}/
│   ├── contracts/    # Repository and service interfaces
│   ├── entities/     # Domain objects (plain TypeScript)
│   └── services/     # Use cases — one class, one public method: execute()
└── {capability}/
    └── contracts/    # Outbound port: llm/, email/, billing/
```

A port is an interface the domain declares and an outer layer fills. It belongs
in `core/` even when `core/` has no consumer for it yet: the point of the
interface is that the domain owns the shape and the vendor does not. Declaring
it next to the implementation inverts the dependency rule, because every
consumer then has to import from `infrastructure/` to name the type it depends
on, and swapping the vendor becomes a change to every call site instead of one
import.

---

## `infrastructure/`

Concrete implementations of `core/` contracts.

```
infrastructure/
├── database/       # Supabase client (client.ts, server.ts, admin.ts) + generated types
├── repositories/   # Implement core repository contracts
├── llm/            # AnthropicProvider — implements core/llm/contracts
├── email/          # ResendProvider — implements core/email/contracts
└── billing/        # PolarProvider — implements core/billing/contracts
```

---

## `features/`

React UI layer. One folder per product feature. No business logic, no direct DB calls.

```
features/
└── {feature}/
    ├── components/
    └── hooks/
```

---

## `shared/`

```
shared/
├── components/ui/    # shadcn/Radix primitives
├── components/       # Shared layout pieces
├── config/           # assertEnv and app-wide config
├── errors/           # Full error hierarchy
├── http/             # safeGet — GET for a URL others can influence
├── i18n/             # next-intl config, request handler, messages
├── providers/        # App-wide React providers (TanStack Query)
├── stores/           # Zustand client/UI state stores
└── utils/            # api-handler, rate-limit, cn()
```

---

## `app/`

Thin handlers only — validate input, inject infrastructure, call core service, return response.

A handler that only forwards to one port, with no decision in between, calls the adapter through its contract and skips the service: `checkout` and `customer-portal` do this with `IBillingProvider`. The moment a rule appears (who may buy, what a payment unlocks), it goes into a service in `core/`.

```
app/
├── api/v1/              # REST endpoints
├── (authenticated)/     # Pages behind the session redirect (each page still checks the user)
├── (marketing)/         # Public pages
└── auth/                # Supabase auth flow
```

The route handler is the composition root: it is where a repository and a service are instantiated. The one other place is a session gate in `infrastructure/database/` (`requirePlatformAdmin()`), which composes the auth check with a service so every route gets the gate in one call.

**Composition root pattern:**
```typescript
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const body = Schema.parse(await req.json());
    const supabase = await createClient();
    const repo = new SomeRepository(supabase);
    const service = new SomeService(repo);
    const result = await service.execute({ userId: user.id, ...body });
    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}
```

---

## Do / Don't

- **Do**: Keep `core/` free of all framework imports
- **Do**: Keep `features/` free of business logic
- **Do**: Make route handlers thin — validate, inject, call service, respond
- **Do**: One service class = one use case = one `execute()` method
- **Don't**: Import `infrastructure/` from `core/` or `features/`
- **Don't**: Import `core/` services directly from React components
- **Don't**: Put domain rules in route handlers — they belong in `core/services/`. Logic in a handler cannot be tested without an HTTP request and cannot be reused by another entry point
- **Don't**: Import a payment, email or LLM SDK outside `infrastructure/`. SDKs are adapters; `core/` sees only its own contracts
- **Don't**: Declare a port interface in `infrastructure/` next to its implementation. It lives in `core/<capability>/contracts/` and the adapter imports it
