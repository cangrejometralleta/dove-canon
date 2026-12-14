// HMAC-SHA256 Bearer Token Adapter using Node Standard Library Crypto only.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { TokenIssuer } from "../app/ports.ts";
import { encodeJsonBytes, isInt64, isJsonObject, parseJsonValue } from "../codec/json.ts";
import { errTokenInvalid } from "../faults/faults.ts";

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const MILLISECONDS_PER_SECOND = 1000;
const BASE64_QUANTUM = 4;

export type Clock = () => number;

const systemClock: Clock = () => Date.now();

function encodeBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

function decodeBase64Url(segment: string): Uint8Array | undefined {
  if (segment.length === 0 || !BASE64URL_PATTERN.test(segment)) {
    return undefined;
  }
  if (segment.length % BASE64_QUANTUM === 1) {
    return undefined;
  }
  return new Uint8Array(Buffer.from(segment, "base64url"));
}

function signSegment(secret: string, segment: string): Uint8Array {
  return new Uint8Array(
    createHmac("sha256", Buffer.from(secret, "utf8"))
      .update(segment, "ascii")
      .digest(),
  );
}

export class AccessTokens implements TokenIssuer {
  private readonly secret: string;
  private readonly lifeSeconds: bigint;
  private readonly now: Clock;

  constructor(secret: string, lifeSeconds: number, now: Clock = systemClock) {
    this.secret = secret;
    this.lifeSeconds = BigInt(lifeSeconds);
    this.now = now;
  }

  // Mints a Compact Base64url Claims.Signature Token expiring after lifeSeconds.
  async issueToken(subject: string): Promise<string> {
    if (this.secret.length === 0) {
      throw new Error("token secret is empty");
    }
    if (subject.length === 0) {
      throw new Error("token subject is empty");
    }

    const nowSeconds = BigInt(Math.floor(this.now() / MILLISECONDS_PER_SECOND));
    const claimsBytes = encodeJsonBytes({ sub: subject, exp: nowSeconds + this.lifeSeconds });
    const claimsPart = encodeBase64Url(claimsBytes);
    const signaturePart = encodeBase64Url(signSegment(this.secret, claimsPart));
    return `${claimsPart}.${signaturePart}`;
  }

  // Verifies Signature and Deadline; a Token Dies strictly after its exp Second.
  async verifyToken(token: string): Promise<string> {
    if (this.secret.length === 0) {
      throw errTokenInvalid;
    }

    const parts = splitTokenParts(token);
    if (!parts) {
      throw errTokenInvalid;
    }

    const expectedSig = signSegment(this.secret, parts.claimsPart);
    if (parts.signatureBytes.byteLength !== expectedSig.byteLength) {
      throw errTokenInvalid;
    }
    if (!timingSafeEqual(parts.signatureBytes, expectedSig)) {
      throw errTokenInvalid;
    }

    const claims = readTokenClaims(parts.claimsBytes);
    const nowSeconds = BigInt(Math.floor(this.now() / MILLISECONDS_PER_SECOND));
    if (nowSeconds > claims.exp) {
      throw errTokenInvalid;
    }
    return claims.sub;
  }
}

interface ParsedTokenParts {
  readonly claimsPart: string;
  readonly claimsBytes: Uint8Array;
  readonly signatureBytes: Uint8Array;
}

function splitTokenParts(token: string): ParsedTokenParts | undefined {
  const dot = token.indexOf(".");
  if (dot <= 0 || token.indexOf(".", dot + 1) !== -1) {
    return undefined;
  }
  const claimsPart = token.slice(0, dot);
  const signaturePart = token.slice(dot + 1);
  const claimsBytes = decodeBase64Url(claimsPart);
  const signatureBytes = decodeBase64Url(signaturePart);
  if (!claimsBytes || !signatureBytes) {
    return undefined;
  }
  return { claimsPart, claimsBytes, signatureBytes };
}

interface TokenClaims {
  readonly sub: string;
  readonly exp: bigint;
}

function readTokenClaims(claimsBytes: Uint8Array): TokenClaims {
  let parsed;
  try {
    parsed = parseJsonValue(claimsBytes);
  } catch {
    throw errTokenInvalid;
  }
  if (!isJsonObject(parsed)) {
    throw errTokenInvalid;
  }

  const sub = parsed["sub"];
  const exp = parsed["exp"];
  if (typeof sub !== "string" || sub.length === 0 || !isInt64(exp)) {
    throw errTokenInvalid;
  }
  return { sub, exp };
}
