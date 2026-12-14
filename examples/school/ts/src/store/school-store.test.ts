import assert from "node:assert/strict";
import { describe, it } from "node:test";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { MAX_INT64, asCourseId, asRut, asStudentId, errRutTaken } from "../school/school.ts";
import { courseRows, studentRows } from "./models.ts";
import { SchoolStore, openSchoolStore } from "./school-store.ts";

describe("SQLite Drizzle school store", () => {
  it("insertsSelectsUpdatesDeletesOrdersAndWindowsWithExact64BitPrecision", async () => {
    const store = openSchoolStore(":memory:");
    try {
      const c2 = await store.insertCourse({ id: asCourseId(0n), code: "b-code", name: "  Lower  " });
      const c1 = await store.insertCourse({ id: asCourseId(0n), code: "B-code", name: "Upper" });
      const c3 = await store.insertCourse({ id: asCourseId(0n), code: "B-code", name: "Tie" });

      // Binary text order: "B-code" (0x42) < "b-code" (0x62); ties break by id asc.
      const allCourses = await store.selectCourses({ windowed: false, page: 0n, size: 0n });
      assert.deepEqual(
        allCourses.map((c) => [c.id, c.code, c.name]),
        [
          [c1.id, "B-code", "Upper"],
          [c3.id, "B-code", "Tie"],
          [c2.id, "b-code", "  Lower  "],
        ],
      );

      // Exact 64-bit integer survives SQLite round-trip without float rounding.
      const s1 = await store.insertStudent({
        id: asStudentId(0n),
        rut: asRut("11111111-1"),
        name: "beta",
        age: MAX_INT64,
        courseId: c1.id,
      });
      const s2 = await store.insertStudent({
        id: asStudentId(0n),
        rut: asRut("12345678-5"),
        name: "Beta",
        age: 20n,
        courseId: c1.id,
      });
      const s3 = await store.insertStudent({
        id: asStudentId(0n),
        rut: asRut("22222222-2"),
        name: "Beta",
        age: 21n,
        courseId: c2.id,
      });

      assert.equal(s1.age, MAX_INT64);
      assert.equal((await store.selectStudent(s1.id))?.age, MAX_INT64);

      const ordered = await store.selectStudents({ windowed: false, page: 0n, size: 0n });
      assert.deepEqual(
        ordered.map((s) => s.id),
        [s2.id, s3.id, s1.id],
      );

      // Pagination windowing and beyond-64-bit window.
      const paged = await store.selectStudents({ windowed: true, page: 1n, size: 2n });
      assert.deepEqual(
        paged.map((s) => s.id),
        [s1.id],
      );
      assert.deepEqual(
        await store.selectStudents({ windowed: true, page: MAX_INT64 + 1n, size: 10n }),
        [],
      );
      assert.deepEqual(
        await store.selectStudents({ windowed: true, page: 0n, size: MAX_INT64 + 1n }),
        [],
      );

      // Updating a student with its own RUT succeeds.
      const updated = await store.updateStudent({ ...s1, name: "  Untrimmed  ", age: 25n });
      assert.equal(updated?.name, "  Untrimmed  ");
      assert.equal(updated?.age, 25n);

      // IDs beyond 64-bit return absence cleanly rather than RangeError.
      const hugeId = MAX_INT64 + 500n;
      assert.equal(await store.selectStudent(asStudentId(hugeId)), undefined);
      assert.equal(await store.updateStudent({ ...s1, id: asStudentId(hugeId) }), undefined);
      assert.equal(await store.deleteStudent(asStudentId(hugeId)), false);
      assert.equal(await store.selectCourse(asCourseId(hugeId)), undefined);

      // Delete works once and returns false after.
      assert.equal(await store.deleteStudent(s1.id), true);
      assert.equal(await store.deleteStudent(s1.id), false);
    } finally {
      store.close();
    }
  });

  it("insertAndUpdateStudentRefuseADuplicateRut", async () => {
    const store = openSchoolStore(":memory:");
    try {
      const course = await store.insertCourse({ id: asCourseId(0n), code: "C1", name: "Course" });
      const first = await store.insertStudent({
        id: asStudentId(0n),
        rut: asRut("11111111-1"),
        name: "Ana",
        age: 20n,
        courseId: course.id,
      });
      const second = await store.insertStudent({
        id: asStudentId(0n),
        rut: asRut("12345678-5"),
        name: "Luis",
        age: 22n,
        courseId: course.id,
      });

      await assert.rejects(
        () =>
          store.insertStudent({
            id: asStudentId(0n),
            rut: asRut("11111111-1"),
            name: "Clone",
            age: 23n,
            courseId: course.id,
          }),
        errRutTaken,
      );

      await assert.rejects(
        () => store.updateStudent({ ...second, rut: first.rut }),
        errRutTaken,
      );
    } finally {
      store.close();
    }
  });

  it("acceptsAnInjectedDrizzleHandleViaConstructorDi", async () => {
    const conn = new Database(":memory:");
    conn.defaultSafeIntegers(true);
    conn.exec(`
      CREATE TABLE courses (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, name TEXT NOT NULL);
      CREATE TABLE students (id INTEGER PRIMARY KEY AUTOINCREMENT, rut TEXT NOT NULL UNIQUE, name TEXT NOT NULL, age INTEGER NOT NULL, course_id INTEGER NOT NULL);
    `);
    const db = drizzle(conn, { schema: { courseRows, studentRows } });
    const store = new SchoolStore(db, () => conn.close());

    try {
      const course = await store.insertCourse({ id: asCourseId(0n), code: "DI1", name: "Injected" });
      assert.equal(course.id, 1n);
      assert.equal((await store.selectCourse(course.id))?.code, "DI1");
    } finally {
      store.close();
    }
  });
});
