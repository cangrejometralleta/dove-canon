// Node HTTP Stream Reading and Response Writing shared by Socket Adapters.

import type { IncomingMessage, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { MAX_BODY_BYTES, buildRequest } from "../transport/transport.ts";
import type { Request, Response } from "../transport/transport.ts";
import { encodeResponse, splitRequestTarget } from "./dispatch.ts";

const HTTP_NO_CONTENT = 204;

export interface ListenTarget {
  readonly host: string;
  readonly port: number;
}

function readNodeHeaders(req: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers[key.toLowerCase()] = value;
    } else if (Array.isArray(value)) {
      headers[key.toLowerCase()] = value.join(", ");
    }
  }
  return headers;
}

// Reads a Node IncomingMessage into a Transport Request while Enforcing MAX_BODY_BYTES.
export async function readNodeRequest(
  req: IncomingMessage,
  rawTargetOverride?: string,
): Promise<Request> {
  const target = splitRequestTarget(rawTargetOverride ?? req.url ?? "/");
  const chunks: Buffer[] = [];
  let total = 0;
  let bodyTooLarge = false;

  for await (const rawChunk of req) {
    const chunk = typeof rawChunk === "string" ? Buffer.from(rawChunk) : (rawChunk as Buffer);
    total += chunk.byteLength;
    if (total > MAX_BODY_BYTES) {
      bodyTooLarge = true;
      continue;
    }
    chunks.push(chunk);
  }

  const body = bodyTooLarge ? new Uint8Array(0) : new Uint8Array(Buffer.concat(chunks, total));
  return buildRequest({
    method: req.method ?? "GET",
    path: target.path,
    rawQuery: target.rawQuery,
    headers: readNodeHeaders(req),
    body,
    bodyTooLarge,
  });
}

// Writes a Transport Response to a Node ServerResponse, omitting Body on 204.
export function writeNodeResponse(res: ServerResponse, response: Response): void {
  const encoded = encodeResponse(response);
  res.statusCode = encoded.status;
  for (const [key, value] of Object.entries(encoded.headers)) {
    res.setHeader(key, value);
  }
  if (encoded.status === HTTP_NO_CONTENT) {
    res.end();
    return;
  }
  res.setHeader("content-length", String(encoded.body.byteLength));
  res.end(encoded.body);
}

// Parses a "host:port" or ":port" Listen Address into Host and Numeric Port.
export function parseListenAddress(address: string): ListenTarget {
  const lastColon = address.lastIndexOf(":");
  if (lastColon === -1) {
    throw new Error(`listen address must include a port: "${address}"`);
  }
  const rawHost = address.slice(0, lastColon).replace(/^\[/, "").replace(/\]$/, "");
  const rawPort = address.slice(lastColon + 1);
  const port = Number.parseInt(rawPort, 10);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`invalid listen port in address: "${address}"`);
  }
  return {
    host: rawHost.length === 0 ? "0.0.0.0" : rawHost,
    port,
  };
}

export function formatBoundAddress(address: string | AddressInfo | null): string {
  if (!address || typeof address === "string") {
    return address ?? "";
  }
  const host = address.family === "IPv6" ? `[${address.address}]` : address.address;
  return `${host}:${address.port}`;
}
