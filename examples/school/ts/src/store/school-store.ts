// Drizzle + SQLite Store fulfilling StudentStore and CourseStore via Constructor DI.

import Database from "better-sqlite3";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { CourseStore, StudentStore } from "../app/ports.ts";
import { MAX_INT64, errRutTaken, isPageBeyondRange } from "../school/school.ts";
import type { Course, CourseId, Page, Student, StudentId } from "../school/school.ts";
import {
  courseRows,
  decodeCourseRow,
  decodeStudentRow,
  encodeCourseRow,
  encodeStudentRow,
  studentRows,
} from "./models.ts";

const SCHEMA = { courseRows, studentRows };
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

export type SchoolDatabase = BetterSQLite3Database<typeof SCHEMA>;

const CREATE_COURSES_SQL = `
  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    name TEXT NOT NULL
  )
`;

const CREATE_STUDENTS_SQL = `
  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rut TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
    course_id INTEGER NOT NULL
  )
`;

function isSqliteIdInRange(id: bigint): boolean {
  return id >= 1n && id <= MAX_INT64;
}

function computeSqlWindow(page: Page): { readonly limit: number; readonly offset: number } | undefined {
  if (isPageBeyondRange(page)) {
    return undefined;
  }
  const offset = page.page * page.size;
  if (offset > MAX_SAFE_BIGINT) {
    return undefined;
  }
  const limit = page.size > MAX_SAFE_BIGINT ? Number.MAX_SAFE_INTEGER : Number(page.size);
  return { limit, offset: Number(offset) };
}

function isUniqueConstraintError(error: unknown): boolean {
  let current: unknown = error;
  while (current !== null && typeof current === "object") {
    const record = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (record.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return true;
    }
    if (typeof record.message === "string" && record.message.includes("UNIQUE constraint failed")) {
      return true;
    }
    current = record.cause;
  }
  return false;
}

export class SchoolStore implements StudentStore, CourseStore {
  private readonly db: SchoolDatabase;
  private readonly closeHandle?: (() => void) | undefined;

  constructor(db: SchoolDatabase, closeHandle?: () => void) {
    this.db = db;
    this.closeHandle = closeHandle;
  }

  static open(databasePath: string): SchoolStore {
    return openSchoolStore(databasePath);
  }

  close(): void {
    this.closeHandle?.();
  }

  async selectStudents(page: Page): Promise<Student[]> {
    const ordered = this.db
      .select()
      .from(studentRows)
      .orderBy(asc(studentRows.name), asc(studentRows.id));

    if (!page.windowed) {
      return ordered.all().map(decodeStudentRow);
    }
    const sqlWindow = computeSqlWindow(page);
    if (!sqlWindow) {
      return [];
    }
    return ordered.limit(sqlWindow.limit).offset(sqlWindow.offset).all().map(decodeStudentRow);
  }

  async selectStudent(id: StudentId): Promise<Student | undefined> {
    if (!isSqliteIdInRange(id)) {
      return undefined;
    }
    const row = this.db.select().from(studentRows).where(eq(studentRows.id, id)).get();
    return row ? decodeStudentRow(row) : undefined;
  }

  async insertStudent(student: Student): Promise<Student> {
    try {
      const inserted = this.db
        .insert(studentRows)
        .values(encodeStudentRow(student))
        .returning()
        .get();
      return decodeStudentRow(inserted);
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw errRutTaken;
      }
      throw error;
    }
  }

  async updateStudent(student: Student): Promise<Student | undefined> {
    if (!isSqliteIdInRange(student.id)) {
      return undefined;
    }
    try {
      const updated = this.db
        .update(studentRows)
        .set(encodeStudentRow(student))
        .where(eq(studentRows.id, student.id))
        .returning()
        .get();
      return updated ? decodeStudentRow(updated) : undefined;
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw errRutTaken;
      }
      throw error;
    }
  }

  async deleteStudent(id: StudentId): Promise<boolean> {
    if (!isSqliteIdInRange(id)) {
      return false;
    }
    const deleted = this.db
      .delete(studentRows)
      .where(eq(studentRows.id, id))
      .returning({ id: studentRows.id })
      .get();
    return deleted !== undefined;
  }

  async selectCourses(page: Page): Promise<Course[]> {
    const ordered = this.db
      .select()
      .from(courseRows)
      .orderBy(asc(courseRows.code), asc(courseRows.id));

    if (!page.windowed) {
      return ordered.all().map(decodeCourseRow);
    }
    const sqlWindow = computeSqlWindow(page);
    if (!sqlWindow) {
      return [];
    }
    return ordered.limit(sqlWindow.limit).offset(sqlWindow.offset).all().map(decodeCourseRow);
  }

  async selectCourse(id: CourseId): Promise<Course | undefined> {
    if (!isSqliteIdInRange(id)) {
      return undefined;
    }
    const row = this.db.select().from(courseRows).where(eq(courseRows.id, id)).get();
    return row ? decodeCourseRow(row) : undefined;
  }

  async insertCourse(course: Course): Promise<Course> {
    const inserted = this.db
      .insert(courseRows)
      .values(encodeCourseRow(course))
      .returning()
      .get();
    return decodeCourseRow(inserted);
  }
}

// Opens a Local SQLite Database, Ensures Tables Exist, and Injects Drizzle into SchoolStore.
export function openSchoolStore(databasePath: string): SchoolStore {
  const connection = new Database(databasePath);
  connection.defaultSafeIntegers(true);
  connection.exec(CREATE_COURSES_SQL);
  connection.exec(CREATE_STUDENTS_SQL);
  const db = drizzle(connection, { schema: SCHEMA });
  return new SchoolStore(db, () => connection.close());
}
