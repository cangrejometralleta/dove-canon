import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  CourseStore,
  EnrollmentNotifier,
  RutRegistry,
  StudentStore,
  TokenIssuer,
} from "../app/ports.ts";
import { SchoolService, TOKEN_SUBJECT } from "../app/service.ts";
import { parseJsonValue } from "../codec/json.ts";
import { errTokenInvalid } from "../faults/faults.ts";
import {
  asCourseId,
  asStudentId,
  compareTextBinary,
  errRegistryUnavailable,
  errRutTaken,
  windowItems,
} from "../school/school.ts";
import type { Course, CourseId, Page, Rut, Student, StudentId } from "../school/school.ts";
import { dispatchRequest } from "../serving/dispatch.ts";
import { buildRequest } from "../transport/transport.ts";
import type { Libretto, Response } from "../transport/transport.ts";
import { buildSchoolLibretto } from "./handler.ts";

const ENCODER = new TextEncoder();
const AUTH = { authorization: "Bearer valid-token" };

class DoorFakes implements StudentStore, CourseStore, TokenIssuer, RutRegistry, EnrollmentNotifier {
  readonly students = new Map<bigint, Student>();
  readonly courses = new Map<bigint, Course>();
  readonly registered = new Set<string>(["11111111-1", "12345678-5"]);
  registryDown = false;
  notifierFails = false;
  storeExplodes = false;
  private nextStudent = 1n;
  private nextCourse = 1n;

  async issueToken(subject: string): Promise<string> {
    if (this.storeExplodes) throw new Error("crypto boom");
    return `signed-${subject}`;
  }
  async verifyToken(token: string): Promise<string> {
    if (token === "valid-token") return TOKEN_SUBJECT;
    throw errTokenInvalid;
  }
  async selectStudents(page: Page): Promise<Student[]> {
    if (this.storeExplodes) throw new Error("sqlite driver crashed");
    const list = [...this.students.values()].sort(
      (a, b) => compareTextBinary(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
    return windowItems(list, page);
  }
  async selectStudent(id: StudentId): Promise<Student | undefined> {
    return this.students.get(id);
  }
  async insertStudent(student: Student): Promise<Student> {
    for (const s of this.students.values()) {
      if (s.rut === student.rut) throw errRutTaken;
    }
    const created: Student = { ...student, id: asStudentId(this.nextStudent) };
    this.nextStudent += 1n;
    this.students.set(created.id, created);
    return created;
  }
  async updateStudent(student: Student): Promise<Student | undefined> {
    if (!this.students.has(student.id)) return undefined;
    for (const s of this.students.values()) {
      if (s.id !== student.id && s.rut === student.rut) throw errRutTaken;
    }
    this.students.set(student.id, student);
    return student;
  }
  async deleteStudent(id: StudentId): Promise<boolean> {
    return this.students.delete(id);
  }
  async selectCourses(page: Page): Promise<Course[]> {
    const list = [...this.courses.values()].sort(
      (a, b) => compareTextBinary(a.code, b.code) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
    return windowItems(list, page);
  }
  async selectCourse(id: CourseId): Promise<Course | undefined> {
    return this.courses.get(id);
  }
  async insertCourse(course: Course): Promise<Course> {
    const created: Course = { ...course, id: asCourseId(this.nextCourse) };
    this.nextCourse += 1n;
    this.courses.set(created.id, created);
    return created;
  }
  async confirmRut(rut: Rut): Promise<boolean> {
    if (this.registryDown) throw errRegistryUnavailable;
    return this.registered.has(rut);
  }
  async announceEnrollment(): Promise<void> {
    if (this.notifierFails) throw new Error("notice failed");
  }
}

function setupDoor(): { fakes: DoorFakes; routes: Libretto } {
  const fakes = new DoorFakes();
  const service = new SchoolService({
    students: fakes,
    courses: fakes,
    tokens: fakes,
    registry: fakes,
    notifier: fakes,
    rules: { minimumAgeYears: 18 },
    logError: () => {},
  });
  return { fakes, routes: buildSchoolLibretto(service, fakes) };
}

function readJson(res: Response): Record<string, unknown> {
  return parseJsonValue(res.body) as Record<string, unknown>;
}

describe("School door and handlers", () => {
  it("eachRouteAnswersWithItsDeclaredStatus", async () => {
    const { routes } = setupDoor();

    const tok = await dispatchRequest(routes, buildRequest({ method: "POST", path: "/token" }));
    assert.equal(tok.status, 201);
    assert.equal(tok.contentType, "application/json");
    assert.equal(readJson(tok)["token"], "signed-student-registry");

    const openCourse = await dispatchRequest(
      routes,
      buildRequest({
        method: "POST",
        path: "/courses",
        headers: AUTH,
        body: ENCODER.encode(`{"code":"CS1","name":"Intro"}`),
      }),
    );
    assert.equal(openCourse.status, 201);

    const listCourses = await dispatchRequest(
      routes,
      buildRequest({ method: "GET", path: "/courses", headers: { authorization: "bEaReR valid-token" } }),
    );
    assert.equal(listCourses.status, 200);

    const getCourse = await dispatchRequest(
      routes,
      buildRequest({ method: "GET", path: "/courses/1", headers: AUTH }),
    );
    assert.equal(getCourse.status, 200);

    const createStudent = await dispatchRequest(
      routes,
      buildRequest({
        method: "POST",
        path: "/students",
        headers: AUTH,
        body: ENCODER.encode(`{"rut":"11111111-1","name":"Ana","age":20,"courseId":1}`),
      }),
    );
    assert.equal(createStudent.status, 201);

    const listStudents = await dispatchRequest(
      routes,
      buildRequest({ method: "GET", path: "/students", headers: AUTH }),
    );
    assert.equal(listStudents.status, 200);

    const getStudent = await dispatchRequest(
      routes,
      buildRequest({ method: "GET", path: "/students/1", headers: AUTH }),
    );
    assert.equal(getStudent.status, 200);

    const putStudent = await dispatchRequest(
      routes,
      buildRequest({
        method: "PUT",
        path: "/students/1",
        headers: AUTH,
        body: ENCODER.encode(`{"rut":"11111111-1","name":"Ana Two","age":21,"courseId":1}`),
      }),
    );
    assert.equal(putStudent.status, 200);

    const delStudent = await dispatchRequest(
      routes,
      buildRequest({ method: "DELETE", path: "/students/1", headers: AUTH }),
    );
    assert.equal(delStudent.status, 204);
    assert.equal(delStudent.contentType, "");
    assert.equal(delStudent.body.byteLength, 0);
  });

  it("everyRouteButTheTokenRefusesAnUnnamedCallerBeforeOtherChecks", async () => {
    const { routes } = setupDoor();
    const guardedCalls = [
      buildRequest({ method: "GET", path: "/students", rawQuery: "page=bad" }),
      buildRequest({ method: "POST", path: "/students", body: ENCODER.encode("not-json") }),
      buildRequest({ method: "GET", path: "/students/bad" }),
      buildRequest({ method: "PUT", path: "/students/bad", body: ENCODER.encode("not-json") }),
      buildRequest({ method: "DELETE", path: "/students/bad" }),
      buildRequest({ method: "GET", path: "/courses", rawQuery: "size=0" }),
      buildRequest({ method: "POST", path: "/courses", body: ENCODER.encode("not-json") }),
      buildRequest({ method: "GET", path: "/courses/bad" }),
    ];

    for (const req of guardedCalls) {
      const res = await dispatchRequest(routes, req);
      assert.equal(res.status, 401, `${req.method} ${req.path} must answer 401 before validation`);
      assert.deepEqual(readJson(res), { error: "token is Invalid or Expired" });
    }
  });

  it("eachFaultReachesTheEdgeWholeWithSpelledStatusAndReason", async () => {
    const { fakes, routes } = setupDoor();
    await dispatchRequest(
      routes,
      buildRequest({
        method: "POST",
        path: "/courses",
        headers: AUTH,
        body: ENCODER.encode(`{"code":"CS1","name":"Intro"}`),
      }),
    );
    await dispatchRequest(
      routes,
      buildRequest({
        method: "POST",
        path: "/students",
        headers: AUTH,
        body: ENCODER.encode(`{"rut":"11111111-1","name":"Ana","age":20,"courseId":1}`),
      }),
    );

    const cases: ReadonlyArray<readonly [string, ReturnType<typeof buildRequest>, number, string]> = [
      [
        "Name is Empty",
        buildRequest({ method: "POST", path: "/students", headers: AUTH, body: ENCODER.encode(`{"rut":"12345678-5","name":" ","age":20,"courseId":1}`) }),
        400,
        "name is Empty",
      ],
      [
        "Code is Empty",
        buildRequest({ method: "POST", path: "/courses", headers: AUTH, body: ENCODER.encode(`{"code":" ","name":"Intro"}`) }),
        400,
        "code is Empty",
      ],
      [
        "RUT is Invalid",
        buildRequest({ method: "POST", path: "/students", headers: AUTH, body: ENCODER.encode(`{"rut":"11111111-9","name":"Luis","age":20,"courseId":1}`) }),
        400,
        "rut Fails its Check Digit",
      ],
      [
        "Age is too Low",
        buildRequest({ method: "POST", path: "/students", headers: AUTH, body: ENCODER.encode(`{"rut":"12345678-5","name":"Luis","age":17,"courseId":1}`) }),
        400,
        "age Must be 18 or more",
      ],
      [
        "Page is Invalid",
        buildRequest({ method: "GET", path: "/students", rawQuery: "page=abc", headers: AUTH }),
        400,
        "page or size is not valid",
      ],
      [
        "Body is Broken",
        buildRequest({ method: "POST", path: "/courses", headers: AUTH, body: ENCODER.encode(`{bad`) }),
        400,
        "body is not valid JSON",
      ],
      [
        "Path is Broken (before Body on PUT)",
        buildRequest({ method: "PUT", path: "/students/abc", headers: AUTH, body: ENCODER.encode(`{bad`) }),
        400,
        "path Holds no valid Identity",
      ],
      [
        "Token is Invalid",
        buildRequest({ method: "GET", path: "/students", headers: { authorization: "Bearer wrong" } }),
        401,
        "token is Invalid or Expired",
      ],
      [
        "Student Unknown",
        buildRequest({ method: "GET", path: "/students/99", headers: AUTH }),
        404,
        "student not Found",
      ],
      [
        "Course Unknown",
        buildRequest({ method: "GET", path: "/courses/99", headers: AUTH }),
        404,
        "course not Found",
      ],
      [
        "Route Unknown (trailing slash before guard)",
        buildRequest({ method: "GET", path: "/students/" }),
        404,
        "route not Found",
      ],
      [
        "RUT Taken",
        buildRequest({ method: "POST", path: "/students", headers: AUTH, body: ENCODER.encode(`{"rut":"11111111-1","name":"Dup","age":20,"courseId":1}`) }),
        409,
        "rut is already Registered",
      ],
      [
        "RUT Unregistered (even on PUT of unknown student)",
        buildRequest({ method: "PUT", path: "/students/999", headers: AUTH, body: ENCODER.encode(`{"rut":"22222222-2","name":"Ghost","age":20,"courseId":1}`) }),
        422,
        "rut is not in the Registry",
      ],
    ];

    for (const [label, req, status, reason] of cases) {
      const res = await dispatchRequest(routes, req);
      assert.equal(res.status, status, label);
      assert.deepEqual(readJson(res), { error: reason }, label);
    }

    // Registry Unavailable -> 503.
    fakes.registryDown = true;
    const unavail = await dispatchRequest(
      routes,
      buildRequest({
        method: "POST",
        path: "/students",
        headers: AUTH,
        body: ENCODER.encode(`{"rut":"12345678-5","name":"Luis","age":20,"courseId":1}`),
      }),
    );
    assert.equal(unavail.status, 503);
    assert.deepEqual(readJson(unavail), { error: "registry cannot Answer now" });

    // Uncontrolled error -> 500 without leaking driver message.
    fakes.storeExplodes = true;
    const exploded = await dispatchRequest(
      routes,
      buildRequest({ method: "GET", path: "/students", headers: AUTH }),
    );
    assert.equal(exploded.status, 500);
    assert.deepEqual(readJson(exploded), { error: "internal error" });
  });

  it("enrolmentSurvivesAFailedAnnouncement", async () => {
    const { fakes, routes } = setupDoor();
    fakes.notifierFails = true;

    await dispatchRequest(
      routes,
      buildRequest({
        method: "POST",
        path: "/courses",
        headers: AUTH,
        body: ENCODER.encode(`{"code":"CS1","name":"Intro"}`),
      }),
    );

    const res = await dispatchRequest(
      routes,
      buildRequest({
        method: "POST",
        path: "/students",
        headers: AUTH,
        body: ENCODER.encode(`{"rut":"11111111-1","name":"Ana","age":20,"courseId":1}`),
      }),
    );
    assert.equal(res.status, 201);
    assert.equal(readJson(res)["id"], 1n);
  });
});
