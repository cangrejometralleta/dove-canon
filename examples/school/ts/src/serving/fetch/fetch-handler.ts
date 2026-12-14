// Web Standard Fetch Adapter: runs the School Libretto on Edge and Fetch Runtimes.

import { MAX_BODY_BYTES, buildRequest } from "../../transport/transport.ts";
import type { Libretto } from "../../transport/transport.ts";
import { dispatchRequest, encodeResponse } from "../dispatch.ts";

const HTTP_NO_CONTENT = 204;

export type FetchHandler = (request: globalThis.Request) => Promise<globalThis.Response>;

async function readLimitedBody(
  request: globalThis.Request,
): Promise<{ readonly body: Uint8Array; readonly bodyTooLarge: boolean }> {
  if (!request.body) {
    return { body: new Uint8Array(0), bodyTooLarge: false };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let bodyTooLarge = false;

  while (true) {
    const step = await reader.read();
    if (step.done) {
      break;
    }
    const chunk = step.value;
    total += chunk.byteLength;
    if (total > MAX_BODY_BYTES) {
      bodyTooLarge = true;
      await reader.cancel();
      break;
    }
    chunks.push(chunk);
  }

  if (bodyTooLarge) {
    return { body: new Uint8Array(0), bodyTooLarge: true };
  }
  return { body: concatChunks(chunks, total), bodyTooLarge: false };
}

function concatChunks(chunks: readonly Uint8Array[], totalLength: number): Uint8Array {
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function readFetchHeaders(headers: globalThis.Headers): Record<string, string> {
  const result: Record<string, string> = {};
  headers.forEach((value, key) => {
    result[key.toLowerCase()] = value;
  });
  return result;
}

// Creates a Portable Web Standard Fetch Handler with zero Node or Cloud SDK Imports.
export function createFetchHandler(routes: Libretto): FetchHandler {
  return async (webRequest: globalThis.Request): Promise<globalThis.Response> => {
    const parsedUrl = new URL(webRequest.url);
    const { body, bodyTooLarge } = await readLimitedBody(webRequest);

    const transportRequest = buildRequest({
      method: webRequest.method,
      path: parsedUrl.pathname,
      rawQuery: parsedUrl.search.startsWith("?") ? parsedUrl.search.slice(1) : "",
      headers: readFetchHeaders(webRequest.headers),
      body,
      bodyTooLarge,
    });

    const response = await dispatchRequest(routes, transportRequest);
    const encoded = encodeResponse(response);
    if (encoded.status === HTTP_NO_CONTENT) {
      return new globalThis.Response(null, { status: encoded.status });
    }
    return new globalThis.Response(new Uint8Array(encoded.body), {
      status: encoded.status,
      headers: encoded.headers,
    });
  };
}
