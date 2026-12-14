// Storage Shapes: Drizzle SQLite Tables and Explicit Row <-> Business Crossings.

import { customType, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { asCourseId, asRut, asStudentId } from "../school/school.ts";
import type { Course, Student } from "../school/school.ts";

const int64Column = customType<{ data: bigint; driverData: bigint | number }>({
  dataType() {
    return "integer";
  },
  toDriver(value: bigint): bigint {
    return value;
  },
  fromDriver(value: bigint | number): bigint {
    return typeof value === "bigint" ? value : BigInt(value);
  },
});

const int64PrimaryKey = customType<{ data: bigint; driverData: bigint | number; default: true }>({
  dataType() {
    return "integer";
  },
  toDriver(value: bigint): bigint {
    return value;
  },
  fromDriver(value: bigint | number): bigint {
    return typeof value === "bigint" ? value : BigInt(value);
  },
});

export const courseRows = sqliteTable("courses", {
  id: int64PrimaryKey("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
});

export const studentRows = sqliteTable("students", {
  id: int64PrimaryKey("id").primaryKey(),
  rut: text("rut").notNull().unique(),
  name: text("name").notNull(),
  age: int64Column("age").notNull(),
  courseId: int64Column("course_id").notNull(),
});

export type CourseRow = typeof courseRows.$inferSelect;
export type NewCourseRow = typeof courseRows.$inferInsert;
export type StudentRow = typeof studentRows.$inferSelect;
export type NewStudentRow = typeof studentRows.$inferInsert;

export function encodeStudentRow(student: Student): NewStudentRow {
  return {
    rut: student.rut,
    name: student.name,
    age: student.age,
    courseId: student.courseId,
  };
}

export function decodeStudentRow(row: StudentRow): Student {
  return {
    id: asStudentId(row.id),
    rut: asRut(row.rut),
    name: row.name,
    age: row.age,
    courseId: asCourseId(row.courseId),
  };
}

export function encodeCourseRow(course: Course): NewCourseRow {
  return {
    code: course.code,
    name: course.name,
  };
}

export function decodeCourseRow(row: CourseRow): Course {
  return {
    id: asCourseId(row.id),
    code: row.code,
    name: row.name,
  };
}
