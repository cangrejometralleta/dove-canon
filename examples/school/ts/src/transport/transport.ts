// Transport Shapes shared by the Door and every Server Adapter.

export const MAX_BODY_BYTES = 1024 * 1024;

export interface Request {
  readonly method: string;
  readonly path: string;
  readonly rawQuery: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: Uint8Array;
  readonly bodyTooLarge: boolean;
  readonly params: Readonly<Record<string, string>>;
  readonly caller: string;
}

export interface RequestInput {
  readonly method: string;
  readonly path: string;
  readonly rawQuery?: string | undefined;
  readonly headers?: Readonly<Record<string, string>> | undefined;
  readonly body?: Uint8Array | undefined;
  readonly bodyTooLarge?: boolean | undefined;
  readonly params?: Readonly<Record<string, string>> | undefined;
  readonly caller?: string | undefined;
}

export interface Response {
  readonly status: number;
  readonly contentType: string;
  readonly body: Uint8Array;
}

export type Handler = (request: Request) => Promise<Response>;

export interface Route {
  readonly method: string;
  readonly pattern: string;
  readonly handle: Handler;
}

export type Libretto = readonly Route[];

export interface Running {
  readonly address: string;
  close(): Promise<void>;
}

export interface Server {
  start(address: string, routes: Libretto): Promise<Running>;
}

const EMPTY_BODY = new Uint8Array(0);

// Normalizes Header names to Lowercase so every Adapter Reads them one Way.
function normalizeHeaders(headers?: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
  if (!headers) {
    return {};
  }
  const normalized: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    normalized[name.toLowerCase()] = value;
  }
  return normalized;
}

// Builds a Transport Request with Normalized Headers and Explicit Defaults.
export function buildRequest(input: RequestInput): Request {
  const body = input.body ?? EMPTY_BODY;
  const bodyTooLarge = input.bodyTooLarge === true || body.byteLength > MAX_BODY_BYTES;
  return {
    method: input.method.toUpperCase(),
    path: input.path,
    rawQuery: input.rawQuery ?? "",
    headers: normalizeHeaders(input.headers),
    body,
    bodyTooLarge,
    params: input.params ?? {},
    caller: input.caller ?? "",
  };
}
