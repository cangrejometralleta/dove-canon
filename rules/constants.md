# Constants

- Global constants hold the same meaning across environments.  
  Keep shared declarative values in descriptive files under `constants/`.
- A value that changes by environment is configuration.  
  Keep it separately under `config/`, in a descriptive YAML, JSON or TOML file.
- Name the file after the concern it holds.  
  `enrollment.production.yaml` Says more than `constants.yaml`.
- Keep algorithmic and protocol constants beside their logic.  
  A deployment must not redefine what the algorithm means.

## Global Constants Define shared Meaning

- Separate global constants from environment defaults.  
  A default can be overridden; a global constant cannot.
- Load global constants separately from environment configuration.  
  Reject environment files or variables that attempt to override them.
- Validate both sets at startup and expose them as separate typed values.  
  Neither set changes during execution.

Shared enrollment states in `constants/enrollment.yaml`:

```yaml
enrollmentStates:
  - pending
  - accepted
  - rejected
```

Development and production read the same file.  
Changing these states changes the application contract,  
so the change travels with the code that uses them.
JSON and TOML equivalents are in
[Configuration Examples](../references/configuration-examples.md).

## Files Describe the Values

- Choose one format per configuration set.  
  YAML, JSON and TOML below are alternatives.
- Give each key a meaning and each quantity a unit.  
  `requestTimeoutSeconds`, never just `timeout`.
- Keep secrets outside versioned files.  
  Inject them through environment variables or a secret store.

Environment defaults in `config/enrollment.defaults.yaml`.  
These values are overridable configuration, never global constants:

```yaml
requestTimeoutSeconds: 5
retryLimit: 2
studentLimit: 30
```

Local overrides in `config/enrollment.development.yaml`:

```yaml
serviceUrl: http://localhost:8080
retryLimit: 0
```

Production overrides in `config/enrollment.production.yaml`:

```yaml
serviceUrl: https://enrollment.example.com
requestTimeoutSeconds: 15
```

JSON and TOML environment-file examples are in
[Configuration Examples](../references/configuration-examples.md).

## Environments Select the Values

- Select the environment explicitly at startup.  
  Reject an unknown environment or a missing selected file.
- Apply the defaults, then the environment file, then declared variables.  
  Later values replace earlier values for the same key.  
  Global constants never enter this override chain.
- Load and validate once at startup; pass typed configuration onward.  
  Reject unknown keys, invalid types and missing required values.

For this example, files hold flat keys.  
An absent key inherits its default; `null` is invalid.

The loader declares these environment variables:

| Variable | Destination | Validation |
| --- | --- | --- |
| `APP_ENV` | File selection | `development` or `production`; required |
| `ENROLLMENT_REQUEST_TIMEOUT_SECONDS` | `requestTimeoutSeconds` | Positive integer |
| `ENROLLMENT_API_TOKEN` | `apiToken` | Nonempty secret; required in production |

Validate `serviceUrl` as an HTTP or HTTPS URL,  
`retryLimit` as a nonnegative integer,  
and `studentLimit` as a positive integer.

With `APP_ENV=production` and  
`ENROLLMENT_REQUEST_TIMEOUT_SECONDS=20`,  
the resolved nonsecret values are:

```yaml
requestTimeoutSeconds: 20
retryLimit: 2
studentLimit: 30
serviceUrl: https://enrollment.example.com
```

The loader implements selection, overrides and validation.  
YAML, JSON and TOML only describe data;  
they do not expand environment variables on their own.

## The Declared Surface

> Proposed. Drawn from one project, cangrejometralleta/muchi-api,
> and not yet weathered by a second.

- A variable nobody declared is a variable nobody finds.  
  `.env.example` is the contract, and it is committed.
- Required variables live uncommented, with a placeholder value.  
  A reader copies the file and sees at once what startup wants.
- Optional overrides live commented, showing the default they replace.  
  The comment documents; it never loads.
- `.env` is local, and git ignores it.  
  The loader reads it when present and says nothing when absent.
- An exported variable wins. The file fills the gaps it left.  
  A shell that sets a value meant it; a file only suggested one.

```sh
# Required. No default Exists, and startup stops without them.
APP_ENV=development
TOKEN_SECRET=replace-with-a-random-32-byte-secret

# Optional overrides; the Defaults shown below apply when unset.
# SCHOOL_PORT=8080
# SERVER=stdlib
```

Three sources, and the order never changes:
the argument, then the environment, then the default.
Each one is more explicit than the one behind it.

## Six Kinds, in three Pairs

> Proposed. Four are Canon above. Domain data and deployment topology
> come from one project and await a second.

A value belongs to exactly one kind. Asking which one answers
where it lives, who may change it, and what breaks if it moves.

**What the code means.** It changes when the code changes.

| Kind | Lives in |
| --- | --- |
| Global constant | `constants/`, a descriptive file |
| Algorithmic constant | beside its logic |

**What the deployment chooses.** It changes when the deployment changes.

| Kind | Lives in |
| --- | --- |
| Environment configuration | `config/school.production.json` |
| Deployment topology | `config/deploy.env` |

**What comes from outside.** It changes when the world changes.

| Kind | Lives in |
| --- | --- |
| Domain data | `config/`, its own file |
| Secret | Injection only, never a file |

- **Domain data changes without a code change and without an environment.**  
  A per-store scraping rule, a tax table, a holiday calendar.  
  It reads like configuration and deploys like content.
- **Deployment topology never reaches the running program.**  
  Region, memory, instance count, service account.  
  The deploy script reads it; the application never opens the file.
- Six kinds do not fit in a head. Three pairs do.  
  Ask which pair first, then which of the two.

## Constants Stay with their Meaning

A unit conversion belongs beside the calculation:

```go
const secondsPerMinute = 60
```

A shared state catalog belongs in `constants/`.  
A timeout belongs in `config/`.  
A conversion factor belongs beside its calculation.

Secrets enter through injection, never through either directory.
