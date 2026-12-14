// AWS Lambda HTTP API v2 Adapter using Structural Types only (zero SDK or Node Imports).

import { MAX_BODY_BYTES, buildRequest } from "../../transport/transport.ts";
import type { Libretto } from "../../transport/transport.ts";
import { dispatchRequest, encodeResponse } from "../dispatch.ts";

const HTTP_NO_CONTENT = 204;
const UTF8_ENCODER = new TextEncoder();
const UTF8_DECODER = new TextDecoder();
const INVALID_UTF8_SENTINEL = new Uint8Array([0xff]);

export interface LambdaHttpEvent {
  readonly rawPath: string;
  readonly rawQueryString?: string | undefined;
  readonly headers?: Readonly<Record<string, string | undefined>> | undefined;
  readonly queryStringParameters?: Readonly<Record<string, string | undefined>> | undefined;
  readonly requestContext: {
    readonly http: {
      readonly method: string;
      readonly path?: string | undefined;
    };
  };
  readonly body?: string | null | undefined;
  readonly isBase64Encoded?: boolean | undefined;
}

export interface LambdaHttpResult {
  readonly statusCode: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  readonly isBase64Encoded: boolean;
}

export type LambdaHandler = (event: LambdaHttpEvent) => Promise<LambdaHttpResult>;

function decodeBase64Bytes(encoded: string): Uint8Array {
  try {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return INVALID_UTF8_SENTINEL;
  }
}

function readLambdaBody(event: LambdaHttpEvent): { readonly body: Uint8Array; readonly bodyTooLarge: boolean } {
  if (event.body === undefined || event.body === null || event.body.length === 0) {
    return { body: new Uint8Array(0), bodyTooLarge: false };
  }
  const body = event.isBase64Encoded
    ? decodeBase64Bytes(event.body)
    : UTF8_ENCODER.encode(event.body);
  const bodyTooLarge = body.byteLength > MAX_BODY_BYTES;
  return { body: bodyTooLarge ? new Uint8Array(0) : body, bodyTooLarge };
}

function readLambdaHeaders(
  headers?: Readonly<Record<string, string | undefined>>,
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headers) {
    return result;
  }
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined) {
      result[key.toLowerCase()] = value;
    }
  }
  return result;
}

function readLambdaQuery(event: LambdaHttpEvent): string {
  if (event.rawQueryString !== undefined) {
    return event.rawQueryString;
  }
  if (!event.queryStringParameters) {
    return "";
  }
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(event.queryStringParameters)) {
    if (value !== undefined) {
      pairs.push(`${key}=${value}`);
    }
  }
  return pairs.join("&");
}

// Creates a Portable AWS Lambda HTTP API v2 Handler with zero AWS SDK or Node Imports.
export function createLambdaHandler(routes: Libretto): LambdaHandler {
  return async (event: LambdaHttpEvent): Promise<LambdaHttpResult> => {
    const { body, bodyTooLarge } = readLambdaBody(event);
    const transportRequest = buildRequest({
      method: event.requestContext.http.method,
      path: event.rawPath || event.requestContext.http.path || "/",
      rawQuery: readLambdaQuery(event),
      headers: readLambdaHeaders(event.headers),
      body,
      bodyTooLarge,
    });

    const response = await dispatchRequest(routes, transportRequest);
    const encoded = encodeResponse(response);
    return {
      statusCode: encoded.status,
      headers: encoded.headers,
      body: encoded.status === HTTP_NO_CONTENT ? "" : UTF8_DECODER.decode(encoded.body),
      isBase64Encoded: false,
    };
  };
}
