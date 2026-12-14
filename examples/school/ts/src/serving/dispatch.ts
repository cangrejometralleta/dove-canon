// Pure Routing, Query Parsing and Response Encoding with zero Node or Vendor Imports.

import { answerFailure } from "../app/answers.ts";
import { errPageInvalid, errRouteUnknown } from "../faults/faults.ts";
import type { Libretto, Request, Response, Route } from "../transport/transport.ts";

export interface SplitTarget {
  readonly path: string;
  readonly rawQuery: string;
}

export interface RouteMatch {
  readonly route: Route;
  readonly params: Readonly<Record<string, string>>;
}

export interface EncodedResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: Uint8Array;
}

// Splits a Raw Request Target into Exact Path and Raw Query without Normalizing Slashes.
export function splitRequestTarget(target: string): SplitTarget {
  const hash = target.indexOf("#");
  const withoutFragment = hash === -1 ? target : target.slice(0, hash);
  const question = withoutFragment.indexOf("?");
  if (question === -1) {
    return { path: withoutFragment || "/", rawQuery: "" };
  }
  return {
    path: withoutFragment.slice(0, question) || "/",
    rawQuery: withoutFragment.slice(question + 1),
  };
}

function decodeQueryComponent(raw: string): string {
  try {
    return decodeURIComponent(raw.replaceAll("+", " "));
  } catch {
    throw errPageInvalid;
  }
}

// Parses a Raw Query String keeping the First Value for Repeated Keys.
export function parseQueryString(rawQuery: string): Map<string, string> {
  const params = new Map<string, string>();
  if (rawQuery.length === 0) {
    return params;
  }

  for (const pair of rawQuery.split("&")) {
    if (pair.length === 0) {
      continue;
    }
    const equals = pair.indexOf("=");
    const rawKey = equals === -1 ? pair : pair.slice(0, equals);
    const rawValue = equals === -1 ? "" : pair.slice(equals + 1);
    const key = decodeQueryComponent(rawKey);
    const value = decodeQueryComponent(rawValue);
    if (!params.has(key)) {
      params.set(key, value);
    }
  }
  return params;
}

function decodePathParam(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function matchPathPattern(pattern: string, path: string): Record<string, string> | undefined {
  const patternParts = pattern.split("/");
  const pathParts = path.split("/");
  if (patternParts.length !== pathParts.length) {
    return undefined;
  }

  const params: Record<string, string> = {};
  for (let index = 0; index < patternParts.length; index += 1) {
    const expected = patternParts[index]!;
    const actual = pathParts[index]!;
    if (expected.startsWith("{") && expected.endsWith("}")) {
      if (actual.length === 0) {
        return undefined;
      }
      const name = expected.slice(1, -1);
      params[name] = decodePathParam(actual);
      continue;
    }
    if (expected !== actual) {
      return undefined;
    }
  }
  return params;
}

// Matches Method and Exact Path Segments; a Trailing Slash never Matches a Base Route.
export function matchRoute(routes: Libretto, method: string, path: string): RouteMatch | undefined {
  const upperMethod = method.toUpperCase();
  for (const route of routes) {
    if (route.method !== upperMethod) {
      continue;
    }
    const params = matchPathPattern(route.pattern, path);
    if (params !== undefined) {
      return { route, params };
    }
  }
  return undefined;
}

// Dispatches a Transport Request to its Matching Route, answering Route Unknown before the Guard.
export async function dispatchRequest(routes: Libretto, request: Request): Promise<Response> {
  const matched = matchRoute(routes, request.method, request.path);
  if (!matched) {
    return answerFailure(errRouteUnknown);
  }

  const routedRequest: Request = {
    ...request,
    params: matched.params,
  };
  try {
    return await matched.route.handle(routedRequest);
  } catch (error: unknown) {
    return answerFailure(error);
  }
}

// Encodes Response Headers cleanly, omitting Content-Type when Empty (e.g. 204).
export function encodeResponse(response: Response): EncodedResponse {
  const headers: Record<string, string> = {};
  if (response.contentType.length > 0) {
    headers["content-type"] = response.contentType;
  }
  return {
    status: response.status,
    headers,
    body: response.body,
  };
}
