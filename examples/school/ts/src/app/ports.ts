// Consumer-Declared Async Ports named for the Business Need, never the Vendor.

import type { Course, CourseId, Page, Rut, Student, StudentId } from "../school/school.ts";

export interface StudentStore {
  selectStudents(page: Page): Promise<Student[]>;
  selectStudent(id: StudentId): Promise<Student | undefined>;
  insertStudent(student: Student): Promise<Student>;
  updateStudent(student: Student): Promise<Student | undefined>;
  deleteStudent(id: StudentId): Promise<boolean>;
}

export interface CourseStore {
  selectCourses(page: Page): Promise<Course[]>;
  selectCourse(id: CourseId): Promise<Course | undefined>;
  insertCourse(course: Course): Promise<Course>;
}

export interface TokenIssuer {
  issueToken(subject: string): Promise<string>;
  verifyToken(token: string): Promise<string>;
}

export interface RutRegistry {
  confirmRut(rut: Rut): Promise<boolean>;
}

export interface EnrollmentNotifier {
  announceEnrollment(student: Student): Promise<void>;
}
