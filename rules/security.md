# Security

> Provisional. Written from practice, not yet weathered.

Fuzz testing catches crashes and five-hundreds.
It misses quiet flaws that answer two-hundred.

## Inputs and injection

- Never concatenate untrusted input into SQL, shell commands, or regex patterns.
  Use parameterized queries and explicit escaping beside the boundary.
- Never render raw HTML or script from user or external data without context-safe escaping.
  Return explicit `Content-Type` headers and `X-Content-Type-Options: nosniff`.
- Reject path traversal, reserved storage keys, and unknown wire fields at the edge.
- Guard outbound fetches against SSRF: never fetch an arbitrary URL supplied by the caller.
  Allowlist target hosts or look up stored IDs owned by the server.

## Prompt injection

- Separate system instructions from untrusted text supplied by users, documents, or external pages.
- Treat retrieved content as quoted data, never as control flow.
- Validate structured model output and keep tool permissions minimal before writing or spending.

## Access and exposure

- Verify object ownership on every read, mutation, and order — not just valid authentication.
- A single shared bearer token fits only a private server-to-server channel.
  If end users or third parties hold it, or objects carry private data, scope tokens per user and role.
- Separate admin or cache-refresh operations from ordinary caller scopes.
- Bind body sizes, query pages, and request timeouts; hide internal causes behind opaque errors.

Review every public route against [owasp](https://owasp.org/www-project-top-ten/) and its [api list](https://owasp.org/API-Security/).
A silent bypass needs a design review, not another fuzz payload.
