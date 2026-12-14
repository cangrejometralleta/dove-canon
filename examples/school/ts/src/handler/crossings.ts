// Explicit Wire <-> Business Crossings so neither Shape Leaks into the other.

import { asCourseId, asRut, asStudentId } from "../school/school.ts";
import type { Course, Student, StudentId } from "../school/school.ts";
import type { CourseBody, CourseView, StudentBody, StudentView, TokenView } from "../wire/wire.ts";

const UNASSIGNED_ID = 0n;

export function buildStudentDraft(id: StudentId, body: StudentBody): Student {
  return {
    id,
    rut: asRut(body.rut),
    name: body.name,
    age: body.age,
    courseId: asCourseId(body.courseId),
  };
}

export function buildNewStudentDraft(body: StudentBody): Student {
  return buildStudentDraft(asStudentId(UNASSIGNED_ID), body);
}

export function renderStudentView(student: Student): StudentView {
  return {
    id: student.id,
    rut: student.rut,
    name: student.name,
    age: student.age,
    courseId: student.courseId,
  };
}

export function buildCourseDraft(body: CourseBody): Course {
  return {
    id: asCourseId(UNASSIGNED_ID),
    code: body.code,
    name: body.name,
  };
}

export function renderCourseView(course: Course): CourseView {
  return {
    id: course.id,
    code: course.code,
    name: course.name,
  };
}

export function renderTokenView(token: string): TokenView {
  return { token };
}
