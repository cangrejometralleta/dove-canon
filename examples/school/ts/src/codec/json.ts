// Strict UTF-8, 64-bit Integer, No-Duplicate-Key JSON Reader and Compact Writer.

export type JsonPrimitive = null | boolean | number | bigint | string;
export type JsonValue = JsonPrimitive | readonly JsonValue[] | JsonObject;
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

export const MIN_INT64 = -9223372036854775808n;
export const MAX_INT64 = 9223372036854775807n;

const MAX_NESTING_DEPTH = 128;
const CODE_SPACE = 0x20;
const CODE_TAB = 0x09;
const CODE_LF = 0x0a;
const CODE_CR = 0x0d;
const CODE_ZERO = 0x30;
const CODE_NINE = 0x39;
const HEX_LENGTH = 4;
const HEX_RADIX = 16;

const UTF8_DECODER = new TextDecoder("utf-8", { fatal: true });
const UTF8_ENCODER = new TextEncoder();

export class JsonSyntaxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JsonSyntaxError";
  }
}

export function decodeUtf8Strict(bytes: Uint8Array): string {
  try {
    return UTF8_DECODER.decode(bytes);
  } catch {
    throw new JsonSyntaxError("input is not valid UTF-8");
  }
}

export function isJsonObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isInt64(value: unknown): value is bigint {
  return typeof value === "bigint" && value >= MIN_INT64 && value <= MAX_INT64;
}

class JsonReader {
  private readonly text: string;
  private position: number;

  constructor(text: string) {
    this.text = text;
    this.position = 0;
  }

  readDocument(): JsonValue {
    this.skipWhitespace();
    const value = this.readValue(0);
    this.skipWhitespace();
    if (this.position !== this.text.length) {
      throw new JsonSyntaxError("unexpected trailing content");
    }
    return value;
  }

  private skipWhitespace(): void {
    while (this.position < this.text.length) {
      const code = this.text.charCodeAt(this.position);
      if (code === CODE_SPACE || code === CODE_TAB || code === CODE_LF || code === CODE_CR) {
        this.position += 1;
      } else {
        break;
      }
    }
  }

  private readValue(depth: number): JsonValue {
    if (depth > MAX_NESTING_DEPTH) {
      throw new JsonSyntaxError("nesting depth exceeded");
    }
    if (this.position >= this.text.length) {
      throw new JsonSyntaxError("unexpected end of input");
    }
    const ch = this.text[this.position];
    if (ch === "{") return this.readObject(depth + 1);
    if (ch === "[") return this.readArray(depth + 1);
    if (ch === '"') return this.readString();
    if (ch === "t") return this.readLiteral("true", true);
    if (ch === "f") return this.readLiteral("false", false);
    if (ch === "n") return this.readLiteral("null", null);
    if (ch === "-" || isDigitCode(this.text.charCodeAt(this.position))) {
      return this.readNumber();
    }
    throw new JsonSyntaxError(`unexpected token at position ${this.position}`);
  }

  private readObject(depth: number): JsonObject {
    this.position += 1;
    this.skipWhitespace();
    const result: Record<string, JsonValue> = {};
    if (this.text[this.position] === "}") {
      this.position += 1;
      return result;
    }

    const seenKeys = new Set<string>();
    while (true) {
      this.skipWhitespace();
      if (this.text[this.position] !== '"') {
        throw new JsonSyntaxError("expected object key");
      }
      const key = this.readString();
      if (seenKeys.has(key)) {
        throw new JsonSyntaxError(`duplicate key: ${key}`);
      }
      seenKeys.add(key);

      this.skipWhitespace();
      this.expectChar(":");
      this.skipWhitespace();
      Object.defineProperty(result, key, {
        value: this.readValue(depth),
        enumerable: true,
        writable: true,
        configurable: true,
      });

      this.skipWhitespace();
      const next = this.text[this.position];
      if (next === "}") {
        this.position += 1;
        return result;
      }
      if (next !== ",") {
        throw new JsonSyntaxError("expected comma or closing brace");
      }
      this.position += 1;
    }
  }

  private readArray(depth: number): readonly JsonValue[] {
    this.position += 1;
    this.skipWhitespace();
    const items: JsonValue[] = [];
    if (this.text[this.position] === "]") {
      this.position += 1;
      return items;
    }

    while (true) {
      this.skipWhitespace();
      items.push(this.readValue(depth));
      this.skipWhitespace();
      const next = this.text[this.position];
      if (next === "]") {
        this.position += 1;
        return items;
      }
      if (next !== ",") {
        throw new JsonSyntaxError("expected comma or closing bracket");
      }
      this.position += 1;
    }
  }

  private readString(): string {
    this.expectChar('"');
    let output = "";
    while (this.position < this.text.length) {
      const code = this.text.charCodeAt(this.position);
      if (code === 0x22) {
        this.position += 1;
        return output;
      }
      if (code < CODE_SPACE) {
        throw new JsonSyntaxError("unescaped control character in string");
      }
      if (code === 0x5c) {
        this.position += 1;
        output += this.readEscape();
        continue;
      }
      output += this.text[this.position]!;
      this.position += 1;
    }
    throw new JsonSyntaxError("unterminated string");
  }

  private readEscape(): string {
    if (this.position >= this.text.length) {
      throw new JsonSyntaxError("unterminated escape sequence");
    }
    const ch = this.text[this.position]!;
    this.position += 1;
    switch (ch) {
      case '"':
        return '"';
      case "\\":
        return "\\";
      case "/":
        return "/";
      case "b":
        return "\b";
      case "f":
        return "\f";
      case "n":
        return "\n";
      case "r":
        return "\r";
      case "t":
        return "\t";
      case "u":
        return this.readUnicodeEscape();
      default:
        throw new JsonSyntaxError(`invalid escape sequence: \\${ch}`);
    }
  }

  private readUnicodeEscape(): string {
    const hex = this.text.slice(this.position, this.position + HEX_LENGTH);
    if (hex.length !== HEX_LENGTH || !/^[0-9a-fA-F]{4}$/.test(hex)) {
      throw new JsonSyntaxError("invalid unicode escape");
    }
    this.position += HEX_LENGTH;
    return String.fromCharCode(Number.parseInt(hex, HEX_RADIX));
  }

  private readNumber(): bigint | number {
    const start = this.position;
    if (this.text[this.position] === "-") {
      this.position += 1;
    }
    this.readIntegerDigits();

    let isFloat = false;
    if (this.text[this.position] === ".") {
      isFloat = true;
      this.position += 1;
      this.readFractionDigits();
    }
    if (this.text[this.position] === "e" || this.text[this.position] === "E") {
      isFloat = true;
      this.position += 1;
      this.readExponentDigits();
    }

    const token = this.text.slice(start, this.position);
    if (!isFloat) {
      return BigInt(token);
    }
    const parsed = Number(token);
    if (!Number.isFinite(parsed)) {
      throw new JsonSyntaxError("number is not finite");
    }
    return parsed;
  }

  private readIntegerDigits(): void {
    if (this.position >= this.text.length) {
      throw new JsonSyntaxError("expected digit in number");
    }
    const first = this.text.charCodeAt(this.position);
    if (first === CODE_ZERO) {
      this.position += 1;
      if (this.position < this.text.length && isDigitCode(this.text.charCodeAt(this.position))) {
        throw new JsonSyntaxError("leading zero in number");
      }
      return;
    }
    if (!isDigitCode(first)) {
      throw new JsonSyntaxError("expected digit in number");
    }
    while (this.position < this.text.length && isDigitCode(this.text.charCodeAt(this.position))) {
      this.position += 1;
    }
  }

  private readFractionDigits(): void {
    if (this.position >= this.text.length || !isDigitCode(this.text.charCodeAt(this.position))) {
      throw new JsonSyntaxError("expected digit after decimal point");
    }
    while (this.position < this.text.length && isDigitCode(this.text.charCodeAt(this.position))) {
      this.position += 1;
    }
  }

  private readExponentDigits(): void {
    const sign = this.text[this.position];
    if (sign === "+" || sign === "-") {
      this.position += 1;
    }
    if (this.position >= this.text.length || !isDigitCode(this.text.charCodeAt(this.position))) {
      throw new JsonSyntaxError("expected digit in exponent");
    }
    while (this.position < this.text.length && isDigitCode(this.text.charCodeAt(this.position))) {
      this.position += 1;
    }
  }

  private readLiteral<T extends boolean | null>(word: string, value: T): T {
    if (!this.text.startsWith(word, this.position)) {
      throw new JsonSyntaxError(`expected ${word}`);
    }
    this.position += word.length;
    return value;
  }

  private expectChar(expected: string): void {
    if (this.text[this.position] !== expected) {
      throw new JsonSyntaxError(`expected '${expected}'`);
    }
    this.position += 1;
  }
}

function isDigitCode(code: number): boolean {
  return code >= CODE_ZERO && code <= CODE_NINE;
}

// Parses one strict UTF-8 JSON document without duplicate keys or trailing tokens.
export function parseJsonValue(source: string | Uint8Array): JsonValue {
  const text = typeof source === "string" ? source : decodeUtf8Strict(source);
  return new JsonReader(text).readDocument();
}

// Serializes a JSON value in compact form, rendering bigints as exact whole numbers.
export function stringifyJson(value: JsonValue): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new JsonSyntaxError("cannot encode non-finite number");
    }
    return String(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stringifyJson(item)).join(",")}]`;
  }

  const parts: string[] = [];
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) {
      parts.push(`${JSON.stringify(key)}:${stringifyJson(entry)}`);
    }
  }
  return `{${parts.join(",")}}`;
}

export function encodeJsonBytes(value: JsonValue): Uint8Array {
  return UTF8_ENCODER.encode(stringifyJson(value));
}
