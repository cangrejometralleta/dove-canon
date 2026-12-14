import assert from "node:assert/strict";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { openCampusOffice } from "../campus/office.ts";
import { parseJsonValue } from "../codec/json.ts";
import { composeSchool } from "../compose.ts";
import { openSchoolStore } from "../store/school-store.ts";
import { AccessTokens } from "../tokens/access-tokens.ts";
import { MAX_BODY_BYTES } from "../transport/transport.ts";
import type { Libretto } from "../transport/transport.ts";
import { ExpressServer } from "./express/express-server.ts";
import { createFetchHandler } from "./fetch/fetch-handler.ts";
import { createLambdaHandler } from "./lambda/lambda-handler.ts";
import { StdlibServer } from "./stdlib.ts";

const SHIPPED_REGISTRY = resolve(import.meta.dirname, "..", "..", "..", "config", "registry.json");

interface WireCall {
  readonly method: string;
  readonly target: string;
  readonly headers?: Readonly<Record<string, string>> | undefined;
  readonly body?: string | undefined;
}

interface WireReply {
  readonly status: number;
  readonly contentType: string;
  readonly body: string;
}

interface AdapterDriver {
  readonly name: string;
  call(req: WireCall): Promise<WireReply>;
  close(): Promise<void>;
}

function buildFreshLibretto(): { libretto: Libretto; close: () => void } {
  const store = openSchoolStore(":memory:");
  const office = openCampusOffice(SHIPPED_REGISTRY, () => {});
  const tokens = new AccessTokens("contract-secret", 600);
  const libretto = composeSchool({
    students: store,
    courses: store,
    tokens,
    registry: office,
    notifier: office,
    rules: { minimumAgeYears: 18 },
    logError: () => {},
  });
  return { libretto, close: () => store.close() };
}

async function openSocketDriver(
  name: string,
  server: StdlibServer | ExpressServer,
): Promise<AdapterDriver> {
  const { libretto, close: closeStore } = buildFreshLibretto();
  const running = await server.start("127.0.0.1:0", libretto);
  return {
    name,
    async call(req: WireCall): Promise<WireReply> {
      const init: RequestInit = {
        method: req.method,
        headers: req.headers ? { ...req.headers } : {},
      };
      if (req.body !== undefined) {
        init.body = req.body;
      }
      const res = await fetch(`http://${running.address}${req.target}`, init);
      return {
        status: res.status,
        contentType: res.headers.get("content-type") ?? "",
        body: await res.text(),
      };
    },
    async close(): Promise<void> {
      await running.close();
      closeStore();
    },
  };
}

function openFetchDriver(): AdapterDriver {
  const { libretto, close: closeStore } = buildFreshLibretto();
  const handler = createFetchHandler(libretto);
  return {
    name: "fetch",
    async call(req: WireCall): Promise<WireReply> {
      const init: RequestInit = {
        method: req.method,
        headers: req.headers ? { ...req.headers } : {},
      };
      if (req.body !== undefined) {
        init.body = req.body;
      }
      const res = await handler(new Request(`http://localhost${req.target}`, init));
      return {
        status: res.status,
        contentType: res.headers.get("content-type") ?? "",
        body: await res.text(),
      };
    },
    async close(): Promise<void> {
      closeStore();
    },
  };
}

function openLambdaDriver(): AdapterDriver {
  const { libretto, close: closeStore } = buildFreshLibretto();
  const handler = createLambdaHandler(libretto);
  return {
    name: "lambda",
    async call(req: WireCall): Promise<WireReply> {
      const q = req.target.indexOf("?");
      const rawPath = q === -1 ? req.target : req.target.slice(0, q);
      const rawQueryString = q === -1 ? "" : req.target.slice(q + 1);
      const res = await handler({
        rawPath,
        rawQueryString,
        headers: req.headers,
        requestContext: { http: { method: req.method, path: rawPath } },
        body: req.body,
        isBase64Encoded: false,
      });
      return {
        status: res.statusCode,
        contentType: res.headers["content-type"] ?? "",
        body: res.body,
      };
    },
    async close(): Promise<void> {
      closeStore();
    },
  };
}

async function runSharedContract(driver: AdapterDriver): Promise<void> {
  // 1. Unknown route and trailing slash answer 404 before guard.
  const trailing = await driver.call({ method: "GET", target: "/students/" });
  assert.equal(trailing.status, 404, `${driver.name}: trailing slash`);
  assert.deepEqual(parseJsonValue(trailing.body), { error: "route not Found" });

  const badMethod = await driver.call({ method: "DELETE", target: "/courses/1" });
  assert.equal(badMethod.status, 404, `${driver.name}: unknown method`);

  // 2. Guarded route without token answers 401.
  const unauth = await driver.call({ method: "GET", target: "/students" });
  assert.equal(unauth.status, 401, `${driver.name}: missing token`);

  // 3. Mint token.
  const tokRes = await driver.call({ method: "POST", target: "/token" });
  assert.equal(tokRes.status, 201, `${driver.name}: POST /token`);
  assert.equal(tokRes.contentType, "application/json");
  const token = (parseJsonValue(tokRes.body) as { token: string }).token;
  const auth = { Authorization: `Bearer ${token}` };

  // 4. Create course ignoring Content-Type header.
  const courseRes = await driver.call({
    method: "POST",
    target: "/courses",
    headers: { ...auth, "Content-Type": "text/plain" },
    body: `{"code":"CS101","name":"Algorithms"}`,
  });
  assert.equal(courseRes.status, 201, `${driver.name}: POST /courses`);
  const courseId = (parseJsonValue(courseRes.body) as { id: bigint }).id;

  // 5. Enroll student, read, update, list, delete.
  const enrollRes = await driver.call({
    method: "POST",
    target: "/students",
    headers: auth,
    body: `{"rut":"11111111-1","name":"Ana","age":20,"courseId":${courseId}}`,
  });
  assert.equal(enrollRes.status, 201, `${driver.name}: POST /students`);
  const studentId = (parseJsonValue(enrollRes.body) as { id: bigint }).id;

  const getRes = await driver.call({ method: "GET", target: `/students/${studentId}`, headers: auth });
  assert.equal(getRes.status, 200, `${driver.name}: GET /students/{id}`);

  const putRes = await driver.call({
    method: "PUT",
    target: `/students/${studentId}`,
    headers: auth,
    body: `{"rut":"12345678-5","name":"Ana Maria","age":21,"courseId":${courseId}}`,
  });
  assert.equal(putRes.status, 200, `${driver.name}: PUT /students/{id}`);

  // 6. Undecodable query and undecodable path return 400, never 500.
  const badQuery = await driver.call({ method: "GET", target: "/students?page=%ZZ", headers: auth });
  assert.equal(badQuery.status, 400, `${driver.name}: undecodable query`);
  assert.deepEqual(parseJsonValue(badQuery.body), { error: "page or size is not valid" });

  const badPath = await driver.call({ method: "GET", target: "/students/%ZZ", headers: auth });
  assert.equal(badPath.status, 400, `${driver.name}: undecodable path`);
  assert.deepEqual(parseJsonValue(badPath.body), { error: "path Holds no valid Identity" });

  // 7. Path identity beyond 64-bit answers 404 Student Unknown, never 400.
  const hugePath = await driver.call({
    method: "GET",
    target: "/students/99999999999999999999999999",
    headers: auth,
  });
  assert.equal(hugePath.status, 404, `${driver.name}: beyond 64-bit path`);
  assert.deepEqual(parseJsonValue(hugePath.body), { error: "student not Found" });

  // 8. Oversized body (> 1 MiB) answers 400 Body is Broken.
  const bigBody = `{"code":"X","name":"${"a".repeat(MAX_BODY_BYTES)}"}`;
  const bigRes = await driver.call({
    method: "POST",
    target: "/courses",
    headers: auth,
    body: bigBody,
  });
  assert.equal(bigRes.status, 400, `${driver.name}: oversized body`);
  assert.deepEqual(parseJsonValue(bigRes.body), { error: "body is not valid JSON" });

  // 9. Delete answers 204 with empty body and no Content-Type, then 404 on retry.
  const delFirst = await driver.call({ method: "DELETE", target: `/students/${studentId}`, headers: auth });
  assert.equal(delFirst.status, 204, `${driver.name}: DELETE first`);
  assert.equal(delFirst.contentType, "", `${driver.name}: 204 omits content-type`);
  assert.equal(delFirst.body, "", `${driver.name}: 204 omits body`);

  const delSecond = await driver.call({ method: "DELETE", target: `/students/${studentId}`, headers: auth });
  assert.equal(delSecond.status, 404, `${driver.name}: DELETE second`);
}

describe("Serving adapter contract across stdlib, express, fetch and lambda", () => {
  it("everyFrameworkAndCloudAdapterAnswersTheSameWay", async () => {
    const drivers: AdapterDriver[] = [
      await openSocketDriver("stdlib", new StdlibServer()),
      await openSocketDriver("express", new ExpressServer()),
      openFetchDriver(),
      openLambdaDriver(),
    ];

    for (const driver of drivers) {
      try {
        await runSharedContract(driver);
      } finally {
        await driver.close();
      }
    }
  });

  it("lambdaAdapterDecodesBase64BodiesAndHandlesMalformedBase64AndQueries", async () => {
    const { libretto, close } = buildFreshLibretto();
    const lambda = createLambdaHandler(libretto);

    try {
      const tokRes = await lambda({
        rawPath: "/token",
        requestContext: { http: { method: "POST" } },
      });
      const token = (parseJsonValue(tokRes.body) as { token: string }).token;

      // Valid base64-encoded JSON body.
      const encodedBody = btoa(`{"code":"LAM1","name":"Lambda Course"}`);
      const created = await lambda({
        rawPath: "/courses",
        headers: { authorization: `Bearer ${token}` },
        requestContext: { http: { method: "POST" } },
        body: encodedBody,
        isBase64Encoded: true,
      });
      assert.equal(created.statusCode, 201);
      assert.equal((parseJsonValue(created.body) as { code: string }).code, "LAM1");

      // Malformed base64 body answers 400 Body is Broken, never 500.
      const badB64 = await lambda({
        rawPath: "/courses",
        headers: { authorization: `Bearer ${token}` },
        requestContext: { http: { method: "POST" } },
        body: "%%%not-base64%%%",
        isBase64Encoded: true,
      });
      assert.equal(badB64.statusCode, 400);
      assert.deepEqual(parseJsonValue(badB64.body), { error: "body is not valid JSON" });

      // Undecodable rawQueryString answers 400 Page is Invalid, never 500.
      const badQuery = await lambda({
        rawPath: "/courses",
        rawQueryString: "page=%ZZ",
        headers: { authorization: `Bearer ${token}` },
        requestContext: { http: { method: "GET" } },
      });
      assert.equal(badQuery.statusCode, 400);
      assert.deepEqual(parseJsonValue(badQuery.body), { error: "page or size is not valid" });
    } finally {
      close();
    }
  });
});
