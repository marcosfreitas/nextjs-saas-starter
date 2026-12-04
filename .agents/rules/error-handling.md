---
paths:
  - "src/shared/errors/**"
  - "src/shared/utils/api-handler.ts"
  - "src/app/**/actions.ts"
  - "src/app/api/**"
  - "src/core/**"
  - "src/infrastructure/**"
---

# Error Handling

## Error hierarchy (`src/shared/errors/index.ts`)

```
BaseError (abstract)
├── DomainError          — business rule violations (400 by default)
│   └── InsufficientCreditsError (402)
└── AppError             — application/infrastructure failures (400 by default)
    ├── UnauthorizedError (401)
    ├── ForbiddenError (403)
    ├── OnboardingRequiredError (403, code ONBOARDING_REQUIRED)
    ├── ResourceNotFoundError (404)
    ├── ConflictError (409)
    ├── PayloadTooLargeError (413)
    ├── RateLimitError (429)
    ├── ExternalApiError (502)
    ├── LLMRefusalError (422) — the model declined; the integration is healthy
    ├── DatabaseError (500)
    ├── ConfigurationError (500)
    └── ValidationError (400)
```

## Rules

1. Throw typed errors — never `throw new Error('something failed')`
2. `core/` throws `DomainError` or `AppError` subtypes only
3. `infrastructure/` wraps external failures in `ExternalApiError` or `DatabaseError`. The provider's own message goes to the server log, not into the error: `handleError()` sends an error's message to the client
4. Route handlers call `handleError(err)` in the catch block — never write manual error responses
5. The `toJSON()` on `BaseError` produces the standard envelope automatically
6. A server action throws the same typed errors. It has no envelope, so it logs a database failure and throws a `DatabaseError` with a message safe to show
7. A helper in `shared/` that has no HTTP meaning is outside this tree on purpose: `renderTemplate` throws a plain `Error` for a programming mistake, and `safeGet` throws `UnsafeResponseError`. The `infrastructure/` code that calls them decides how that maps

## Example

```typescript
// core/
if (credits <= 0) throw new InsufficientCreditsError();

// infrastructure/
const { error } = await this.db.from('users').select('*').eq('id', id).single();
if (error) this.handleError(error, 'findById');

// app/api/
try {
  const result = await service.execute(dto);
  return ok(result);
} catch (err) {
  return handleError(err); // maps everything correctly
}
```
