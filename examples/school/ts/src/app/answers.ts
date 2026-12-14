// Route Wrappers, Caller Guard and Response Encoding for the Door.

import { encodeJsonBytes } from "../codec/json.ts";
import type { JsonValue } from "../codec/json.ts";
import { errTokenInvalid } from "../faults/faults.ts";
import type { Handler, Request, Response } from "../transport/transport.ts";
import type { FailureView } from "../wire/wire.ts";
import type { TokenIssuer } from "./ports.ts";
import { HTTP_NO_CONTENT, readFailureReason, readFaultStatus } from "./statuses.ts";

export const JSON_CONTENT_TYPE = "application/json";

const EMPTY_BODY = new Uint8Array(0);
const BEARER_SCHEME = "bearer";
const WHITESPACE_PATTERN = /\s/;

export type Action = (request: Request) => Promise<unknown>;

function readAuthorizationHeader(headers: Readonly<Record<string, string>>): string | undefined {
  if (headers["authorization"] !== undefined) {
    return headers["authorization"];
  }
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === "authorization") {
      return value;
    }
  }
  return undefined;
}

// Extracts and Verifies the Bearer Caller before a Guarded Action Runs.
export async function authenticateCaller(request: Request, tokens: TokenIssuer): Promise<Request> {
  const header = readAuthorizationHeader(request.headers);
  if (header === undefined) {
    throw errTokenInvalid;
  }

  const space = header.indexOf(" ");
  const scheme = space > 0 ? header.slice(0, space).toLowerCase() : "";
  const rawToken = space > 0 ? header.slice(space + 1) : "";
  if (scheme !== BEARER_SCHEME || rawToken.length === 0 || WHITESPACE_PATTERN.test(rawToken)) {
    throw errTokenInvalid;
  }

  const subject = await tokens.verifyToken(rawToken);
  if (subject.length === 0) {
    throw errTokenInvalid;
  }

  return {
    ...request,
    caller: subject,
  };
}

export function answerValue(status: number, value: unknown): Response {
  if (status === HTTP_NO_CONTENT || value === undefined) {
    return {
      status,
      contentType: "",
      body: EMPTY_BODY,
    };
  }
  return {
    status,
    contentType: JSON_CONTENT_TYPE,
    body: encodeJsonBytes(value as JsonValue),
  };
}

export function answerFailure(error: unknown): Response {
  const status = readFaultStatus(error);
  const view: FailureView = { error: readFailureReason(error) };
  return {
    status,
    contentType: JSON_CONTENT_TYPE,
    body: encodeJsonBytes(view as unknown as JsonValue),
  };
}

// Runs an Unauthenticated Action and Translates its Return or Fault into a Response.
export function openRoute(status: number, action: Action): Handler {
  return async (request: Request): Promise<Response> => {
    try {
      const value = await action(request);
      return answerValue(status, value);
    } catch (error: unknown) {
      return answerFailure(error);
    }
  };
}

// Guards an Action with Bearer Verification before Letting it Read the Request.
export function guardedRoute(tokens: TokenIssuer, status: number, action: Action): Handler {
  return async (request: Request): Promise<Response> => {
    try {
      const authed = await authenticateCaller(request, tokens);
      const value = await action(authed);
      return answerValue(status, value);
    } catch (error: unknown) {
      return answerFailure(error);
    }
  };
}
