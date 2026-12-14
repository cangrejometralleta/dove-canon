import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  CourseStore,
  EnrollmentNotifier,
  RutRegistry,
  StudentStore,
  TokenIssuer,
} from "./app/ports.ts";
import { parseJsonValue } from "./codec/json.ts";
import { composeSchool } from "./compose.ts";
import { errTokenInvalid } from "./faults/faults.ts";
import {
  asCourseId,
  asStudentId,
  compareTextBinary,
  errRutTaken,
  windowItems,
} from "./school/school.ts";
import type { Course, CourseId, Page, Rut, Student, StudentId } from "./school/school.ts";
import { createFetchHandler } from "./serving/fetch/fetch-handler.ts";
import { createLambdaHandler } from "./serving/lambda/lambda-handler.ts";

class InMemorySchool implements StudentStore, CourseStore, TokenIssuer, RutRegistry, EnrollmentNotifier {
  private readonly students = new Map<bigint, Student>();
  private readonly courses = new Map<bigint, Course>();
  private readonly validRuts = new Set<string>(["11111111-1", "12345678-5"]);
  readonly notices: string[] = [];
  private nextStudent = 1n;
  private nextCourse = 1n;

  async issueToken(subject: string): Promise<string> {
    return `fake-jwt:${subject}`;
  }
  async verifyToken(token: string): Promise<string> {
    if (token.startsWith("fake-jwt:")) return token.slice("fake-jwt:".length);
    throw errTokenInvalid;
  }
  async selectStudents(page: Page): Promise<Student[]> {
    const sorted = [...this.students.values()].sort(
      (a, b) => compareTextBinary(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
    return windowItems(sorted, page);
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
    const sorted = [...this.courses.values()].sort(
      (a, b) => compareTextBinary(a.code, b.code) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
    return windowItems(sorted, page);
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
    return this.validRuts.has(rut);
  }
  async announceEnrollment(student: Student): Promise<void> {
    this.notices.push(`student ${student.id} is enrolled`);
  }
}

describe("Pure explicit dependency injection", () => {
  it("explicitDependencyInjectionRunsTheSameLibrettoThroughWebFetchAndLambda", async () => {
    const memory = new InMemorySchool();
    const libretto = composeSchool({
      students: memory,
      courses: memory,
      tokens: memory,
      registry: memory,
      notifier: memory,
      rules: { minimumAgeYears: 18 },
    });

    const handleFetch = createFetchHandler(libretto);
    const handleLambda = createLambdaHandler(libretto);

    // 1. Mint token through Web Fetch.
    const tokenRes = await handleFetch(new Request("https://edge.school/token", { method: "POST" }));
    assert.equal(tokenRes.status, 201);
    const { token } = parseJsonValue(await tokenRes.text()) as { token: string };

    // 2. Open a course through AWS Lambda.
    const courseRes = await handleLambda({
      rawPath: "/courses",
      headers: { authorization: `Bearer ${token}` },
      requestContext: { http: { method: "POST" } },
      body: `{"code":"CLOUD1","name":"Portable Cloud"}`,
    });
    assert.equal(courseRes.statusCode, 201);
    const course = parseJsonValue(courseRes.body) as { id: bigint };

    // 3. Enroll a student through AWS Lambda.
    const enrollRes = await handleLambda({
      rawPath: "/students",
      headers: { authorization: `Bearer ${token}` },
      requestContext: { http: { method: "POST" } },
      body: `{"rut":"11111111-1","name":"Ada","age":24,"courseId":${course.id}}`,
    });
    assert.equal(enrollRes.statusCode, 201);
    const student = parseJsonValue(enrollRes.body) as { id: bigint };
    assert.deepEqual(memory.notices, [`student ${student.id} is enrolled`]);

    // 4. Read that same student back through Web Fetch.
    const getRes = await handleFetch(
      new Request(`https://edge.school/students/${student.id}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    assert.equal(getRes.status, 200);
    assert.equal((parseJsonValue(await getRes.text()) as { name: string }).name, "Ada");

    // 5. Rewrite via Lambda, drop via Web Fetch, verify 404 via Lambda.
    const putRes = await handleLambda({
      rawPath: `/students/${student.id}`,
      headers: { authorization: `Bearer ${token}` },
      requestContext: { http: { method: "PUT" } },
      body: `{"rut":"12345678-5","name":"Ada Lovelace","age":25,"courseId":${course.id}}`,
    });
    assert.equal(putRes.statusCode, 200);

    const dropRes = await handleFetch(
      new Request(`https://edge.school/students/${student.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    assert.equal(dropRes.status, 204);

    const goneRes = await handleLambda({
      rawPath: `/students/${student.id}`,
      headers: { authorization: `Bearer ${token}` },
      requestContext: { http: { method: "GET" } },
    });
    assert.equal(goneRes.statusCode, 404);
    assert.deepEqual(parseJsonValue(goneRes.body), { error: "student not Found" });
  });
});
