# Security

> Provisional. Written from practice, not yet Weathered.

Fuzz testing catches crashes and five-hundreds.
It misses quiet flaws that answer two-hundred.

## Inputs and Injection

- Never concatenate untrusted Input into SQL, shell Commands, or regex Patterns.
  Use parameterized Queries and explicit Escaping beside the boundary.
- Never render raw HTML or script from user or external Data without context-safe Escaping.
  Return explicit `Content-Type` headers and `X-Content-Type-Options: nosniff`.
- Reject path traversal, reserved storage Keys, and unknown wire Fields at the Edge.
- Guard outbound fetches against SSRF: never fetch an arbitrary URL supplied by the Caller.
  Allowlist target Hosts or look up stored IDs owned by the server.

## Prompt Injection

- Separate system Instructions from untrusted text supplied by users, Documents, or external pages.
- Treat retrieved Content as quoted Data, never as control Flow.
- Validate structured Model output and keep tool Permissions minimal before writing or spending.

## Access and Exposure

- Verify object Ownership on every read, mutation, and Order — not just valid Authentication.
- A single shared bearer Token fits only a private server-to-server Channel.
  If end Users or third parties hold it, or Objects carry private Data, scope Tokens per user and Role.
- Separate admin or cache-refresh Operations from ordinary caller Scopes.
- Bind body Sizes, query Pages, and request Timeouts; hide internal Causes behind opaque errors.

Review every public Route against [owasp](https://owasp.org/www-project-top-ten/) and its [api list](https://owasp.org/API-Security/).
A silent bypass needs a design Review, not another fuzz Payload.
