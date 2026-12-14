import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FaultKinds,
  createFault,
  errBodyBroken,
  errPageInvalid,
  errPathBroken,
  errTokenInvalid,
} from "../faults/faults.ts";
import {
  asCourseId,
  asRut,
  asStudentId,
  compareTextBinary,
  errCodeEmpty,
  errCourseUnknown,
  errNameEmpty,
  errRegistryUnavailable,
  errRutTaken,
  errRutUnregistered,
  errStudentUnknown,
  windowItems,
} from "../school/school.ts";
import type { Course, CourseId, Page, Rut, SchoolRules, Student, StudentId } from "../school/school.ts";
import { MAX_BODY_BYTES, buildRequest } from "../transport/transport.ts";
import type {
  CourseStore,
  EnrollmentNotifier,
  RutRegistry,
  StudentStore,
  TokenIssuer,
} from "./ports.ts";
import { SchoolService, TOKEN_SUBJECT } from "./service.ts";
import { readFailureReason, readFaultStatus } from "./statuses.ts";
import { readCourseBody, readPageRequest, readPathNumber, readStudentBody } from "./validation.ts";

const RULES: SchoolRules = { minimumAgeYears: 18 };
const ENCODER = new TextEncoder();

class FakePorts implements StudentStore, CourseStore, TokenIssuer, RutRegistry, EnrollmentNotifier {
  readonly calls: string[] = [];
  readonly announced: Student[] = [];
  readonly students = new Map<bigint, Student>();
  readonly courses = new Map<bigint, Course>();
  readonly registeredRuts = new Set<string>(["11111111-1", "12345678-5", "6-k"]);
  registryUnavailable = false;
  notifierFails = false;
  private nextStudentId = 1n;
  private nextCourseId = 1n;

  async issueToken(subject: string): Promise<string> {
    this.calls.push(`issue:${subject}`);
    return `tok:${subject}`;
  }

  async verifyToken(token: string): Promise<string> {
    if (token === "valid-token") return TOKEN_SUBJECT;
    throw errTokenInvalid;
  }

  async selectStudents(page: Page): Promise<Student[]> {
    this.calls.push("selectStudents");
    const sorted = [...this.students.values()].sort(
      (a, b) => compareTextBinary(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
    return windowItems(sorted, page);
  }

  async selectStudent(id: StudentId): Promise<Student | undefined> {
    this.calls.push(`selectStudent:${id}`);
    return this.students.get(id);
  }

  async insertStudent(student: Student): Promise<Student> {
    this.calls.push("insertStudent");
    for (const existing of this.students.values()) {
      if (existing.rut === student.rut) throw errRutTaken;
    }
    const created: Student = { ...student, id: asStudentId(this.nextStudentId) };
    this.nextStudentId += 1n;
    this.students.set(created.id, created);
    return created;
  }

  async updateStudent(student: Student): Promise<Student | undefined> {
    this.calls.push("updateStudent");
    if (!this.students.has(student.id)) return undefined;
    for (const existing of this.students.values()) {
      if (existing.id !== student.id && existing.rut === student.rut) throw errRutTaken;
    }
    this.students.set(student.id, student);
    return student;
  }

  async deleteStudent(id: StudentId): Promise<boolean> {
    this.calls.push(`deleteStudent:${id}`);
    return this.students.delete(id);
  }

  async selectCourses(page: Page): Promise<Course[]> {
    this.calls.push("selectCourses");
    const sorted = [...this.courses.values()].sort(
      (a, b) => compareTextBinary(a.code, b.code) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
    return windowItems(sorted, page);
  }

  async selectCourse(id: CourseId): Promise<Course | undefined> {
    this.calls.push(`selectCourse:${id}`);
    return this.courses.get(id);
  }

  async insertCourse(course: Course): Promise<Course> {
    this.calls.push("insertCourse");
    const created: Course = { ...course, id: asCourseId(this.nextCourseId) };
    this.nextCourseId += 1n;
    this.courses.set(created.id, created);
    return created;
  }

  async confirmRut(rut: Rut): Promise<boolean> {
    this.calls.push(`confirmRut:${rut}`);
    if (this.registryUnavailable) throw errRegistryUnavailable;
    return this.registeredRuts.has(rut);
  }

  async announceEnrollment(student: Student): Promise<void> {
    this.calls.push(`announce:${student.id}`);
    if (this.notifierFails) {
      throw new Error("notification queue down");
    }
    this.announced.push(student);
  }
}

function buildService(ports: FakePorts, loggedErrors: string[] = []): SchoolService {
  return new SchoolService({
    students: ports,
    courses: ports,
    tokens: ports,
    registry: ports,
    notifier: ports,
    rules: RULES,
    logError: (message) => loggedErrors.push(message),
  });
}

describe("Application status mapping and validation", () => {
  it("readFaultStatusMapsEveryKindToItsSpelledHttpStatus", () => {
    assert.equal(readFaultStatus(createFault(FaultKinds.Invalid, "x")), 400);
    assert.equal(readFaultStatus(createFault(FaultKinds.Unauthorized, "x")), 401);
    assert.equal(readFaultStatus(createFault(FaultKinds.NotFound, "x")), 404);
    assert.equal(readFaultStatus(createFault(FaultKinds.Conflict, "x")), 409);
    assert.equal(readFaultStatus(createFault(FaultKinds.Unprocessable, "x")), 422);
    assert.equal(readFaultStatus(createFault(FaultKinds.Unavailable, "x")), 503);

    const uncontrolled = new Error("SQLITE_BUSY: database is locked");
    assert.equal(readFaultStatus(uncontrolled), 500);
    assert.equal(readFailureReason(uncontrolled), "internal error");
  });

  it("readPathNumberWantsAPositiveWholeNumberAndAllowsBeyond64Bit", () => {
    assert.equal(readPathNumber(buildRequest({ method: "GET", path: "/students/1", params: { id: "1" } })), 1n);
    assert.equal(readPathNumber(buildRequest({ method: "GET", path: "/students/012", params: { id: "012" } })), 12n);
    assert.equal(
      readPathNumber(
        buildRequest({ method: "GET", path: "/students/99999999999999999999999999", params: { id: "99999999999999999999999999" } }),
      ),
      99999999999999999999999999n,
    );

    for (const bad of ["0", "000", "-1", "+1", "1.0", "abc", " 1", "1 ", ""]) {
      assert.throws(
        () => readPathNumber(buildRequest({ method: "GET", path: `/students/${bad}`, params: { id: bad } })),
        errPathBroken,
        `expected "${bad}" to fail`,
      );
    }
  });

  it("readJsonBodyRefusesAnythingButOneWholeObjectWithinLimit", () => {
    const validStudent = buildRequest({
      method: "POST",
      path: "/students",
      body: ENCODER.encode(`{"rut":"11111111-1","name":"Ana","age":20,"courseId":0}`),
    });
    assert.deepEqual(readStudentBody(validStudent), {
      rut: "11111111-1",
      name: "Ana",
      age: 20n,
      courseId: 0n,
    });

    const brokenBodies = [
      ``,
      `[]`,
      `null`,
      `{"rut":"11111111-1","name":"Ana","age":20}`,
      `{"rut":"11111111-1","name":null,"age":20,"courseId":1}`,
      `{"rut":"11111111-1","name":"Ana","age":20.0,"courseId":1}`,
      `{"rut":"11111111-1","name":"Ana","age":1e2,"courseId":1}`,
      `{"rut":"11111111-1","name":"Ana","age":9223372036854775808,"courseId":1}`,
      `{"rut":"11111111-1","name":"Ana","age":20,"courseId":1,"extra":true}`,
      `{"rut":"11111111-1","name":"Ana","age":20,"courseId":1,"rut":"11111111-1"}`,
      `{"rut":"11111111-1","name":"Ana","age":20,"courseId":1} {}`,
    ];

    for (const raw of brokenBodies) {
      assert.throws(
        () => readStudentBody(buildRequest({ method: "POST", path: "/students", body: ENCODER.encode(raw) })),
        errBodyBroken,
        `expected broken body: ${raw}`,
      );
    }

    // Oversized body (> 1 MiB) is rejected as Body is Broken.
    const oversized = new Uint8Array(MAX_BODY_BYTES + 1);
    assert.throws(
      () => readCourseBody(buildRequest({ method: "POST", path: "/courses", body: oversized })),
      errBodyBroken,
    );
  });

  it("readPageRequestHandlesDefaultsFirstKeyAndRejectsNonDigits", () => {
    assert.deepEqual(readPageRequest(buildRequest({ method: "GET", path: "/students" })), {
      windowed: false,
      page: 0n,
      size: 0n,
    });
    assert.deepEqual(readPageRequest(buildRequest({ method: "GET", path: "/students", rawQuery: "page=2" })), {
      windowed: true,
      page: 2n,
      size: 10n,
    });
    assert.deepEqual(readPageRequest(buildRequest({ method: "GET", path: "/students", rawQuery: "size=5" })), {
      windowed: true,
      page: 0n,
      size: 5n,
    });
    assert.deepEqual(
      readPageRequest(buildRequest({ method: "GET", path: "/students", rawQuery: "unknown=abc&page=01&page=bad&size=03" })),
      { windowed: true, page: 1n, size: 3n },
    );

    const invalidQueries = [
      "size=0",
      "page=+1",
      "page=%2B1",
      "page=1e1",
      "page=%201",
      "page=",
      "page",
      "size=",
      "page=0x1",
      "page=-1",
      "page=abc",
      "page=abc&page=0",
      "page=%ZZ",
    ];
    for (const rawQuery of invalidQueries) {
      assert.throws(
        () => readPageRequest(buildRequest({ method: "GET", path: "/students", rawQuery })),
        errPageInvalid,
        `expected invalid query: ${rawQuery}`,
      );
    }
  });
});

describe("School service use cases", () => {
  it("theRegistryIsAskedAfterTheFormAndTheCourse", async () => {
    const ports = new FakePorts();
    const service = buildService(ports);

    // Invalid form stops before Course or Registry.
    await assert.rejects(
      () =>
        service.enrollStudent({
          id: asStudentId(0n),
          rut: asRut("11111111-1"),
          name: "   ",
          age: 20n,
          courseId: asCourseId(99n),
        }),
      errNameEmpty,
    );
    assert.deepEqual(ports.calls, []);

    // Missing course stops before Registry.
    await assert.rejects(
      () =>
        service.enrollStudent({
          id: asStudentId(0n),
          rut: asRut("22222222-2"),
          name: "Ana",
          age: 20n,
          courseId: asCourseId(99n),
        }),
      errCourseUnknown,
    );
    assert.deepEqual(ports.calls, ["selectCourse:99"]);

    // Existing course proceeds to Registry -> Store -> Announce.
    const course = await service.openCourse({ id: asCourseId(0n), code: "CS1", name: "CS" });
    ports.calls.length = 0;

    const created = await service.enrollStudent({
      id: asStudentId(0n),
      rut: asRut("6-K"),
      name: "Ana",
      age: 20n,
      courseId: course.id,
    });
    assert.equal(created.rut, "6-k");
    assert.deepEqual(ports.calls, [
      `selectCourse:${course.id}`,
      "confirmRut:6-k",
      "insertStudent",
      `announce:${created.id}`,
    ]);
  });

  it("enrollStudentRefusesWhatTheRegistryDenies", async () => {
    const ports = new FakePorts();
    const service = buildService(ports);
    const course = await service.openCourse({ id: asCourseId(0n), code: "CS1", name: "CS" });

    await assert.rejects(
      () =>
        service.enrollStudent({
          id: asStudentId(0n),
          rut: asRut("22222222-2"),
          name: "Ana",
          age: 20n,
          courseId: course.id,
        }),
      errRutUnregistered,
    );
    assert.equal(ports.students.size, 0);
    assert.equal(ports.announced.length, 0);
  });

  it("enrollStudentNeverTreatsAnUnknownAsAYes", async () => {
    const ports = new FakePorts();
    ports.registryUnavailable = true;
    const service = buildService(ports);
    const course = await service.openCourse({ id: asCourseId(0n), code: "CS1", name: "CS" });

    await assert.rejects(
      () =>
        service.enrollStudent({
          id: asStudentId(0n),
          rut: asRut("11111111-1"),
          name: "Ana",
          age: 20n,
          courseId: course.id,
        }),
      errRegistryUnavailable,
    );
    assert.equal(ports.students.size, 0);
  });

  it("enrollStudentAnnouncesOnceTheStoreKeepsAndKeepsFailedNoticeInsideAnswer", async () => {
    const ports = new FakePorts();
    ports.notifierFails = true;
    const logged: string[] = [];
    const service = buildService(ports, logged);
    const course = await service.openCourse({ id: asCourseId(0n), code: "CS1", name: "CS" });

    const created = await service.enrollStudent({
      id: asStudentId(0n),
      rut: asRut("11111111-1"),
      name: "Secret Name",
      age: 22n,
      courseId: course.id,
    });
    assert.equal(created.id, 1n);
    assert.equal(ports.students.size, 1);
    assert.equal(logged.length, 1);
    assert.equal(logged[0]!.includes("11111111-1"), false);
    assert.equal(logged[0]!.includes("Secret"), false);
  });

  it("saveStudentAsksTheRegistryAndAnnouncesNothing", async () => {
    const ports = new FakePorts();
    const service = buildService(ports);
    const course = await service.openCourse({ id: asCourseId(0n), code: "CS1", name: "CS" });

    // Nonexistent student with unregistered RUT fails at Registry (422), NOT Store (404).
    await assert.rejects(
      () =>
        service.rewriteStudent({
          id: asStudentId(999n),
          rut: asRut("22222222-2"),
          name: "Ghost",
          age: 20n,
          courseId: course.id,
        }),
      errRutUnregistered,
    );

    // Nonexistent student with registered RUT reaches Store -> Student Unknown (404).
    await assert.rejects(
      () =>
        service.rewriteStudent({
          id: asStudentId(999n),
          rut: asRut("11111111-1"),
          name: "Ghost",
          age: 20n,
          courseId: course.id,
        }),
      errStudentUnknown,
    );

    // Existing student rewrite asks Registry and announces NOTHING.
    const saved = await service.enrollStudent({
      id: asStudentId(0n),
      rut: asRut("11111111-1"),
      name: "Ana",
      age: 20n,
      courseId: course.id,
    });
    ports.announced.length = 0;

    const updated = await service.rewriteStudent({
      id: saved.id,
      rut: asRut("12345678-5"),
      name: "Ana Updated",
      age: 21n,
      courseId: course.id,
    });
    assert.equal(updated.name, "Ana Updated");
    assert.equal(ports.announced.length, 0);
  });

  it("readsListsDropsStudentsAndCreatesReadsListsCoursesThroughPorts", async () => {
    const ports = new FakePorts();
    const service = buildService(ports);

    assert.equal(await service.issueToken(), `tok:${TOKEN_SUBJECT}`);

    await assert.rejects(
      () => service.openCourse({ id: asCourseId(0n), code: " ", name: "Math" }),
      errCodeEmpty,
    );
    await assert.rejects(
      () => service.openCourse({ id: asCourseId(0n), code: "M1", name: " " }),
      errNameEmpty,
    );

    const course = await service.openCourse({ id: asCourseId(0n), code: "M1", name: "Math" });
    assert.deepEqual(await service.readCourse(course.id), course);
    assert.deepEqual(await service.listCourses({ windowed: false, page: 0n, size: 0n }), [course]);
    await assert.rejects(() => service.readCourse(asCourseId(99n)), errCourseUnknown);

    const student = await service.enrollStudent({
      id: asStudentId(0n),
      rut: asRut("11111111-1"),
      name: "Ana",
      age: 20n,
      courseId: course.id,
    });
    assert.deepEqual(await service.readStudent(student.id), student);
    assert.deepEqual(await service.listStudents({ windowed: false, page: 0n, size: 0n }), [student]);

    await service.dropStudent(student.id);
    await assert.rejects(() => service.dropStudent(student.id), errStudentUnknown);
    await assert.rejects(() => service.readStudent(student.id), errStudentUnknown);
  });
});
