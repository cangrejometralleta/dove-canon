// The Application Service: joins Ports in Spec Order without Naming a Vendor.

import {
  checkCourseRecord,
  checkStudentRecord,
  errCourseUnknown,
  errRutUnregistered,
  errStudentUnknown,
} from "../school/school.ts";
import type { Course, CourseId, Page, Rut, SchoolRules, Student, StudentId } from "../school/school.ts";
import type { CourseStore, EnrollmentNotifier, RutRegistry, StudentStore, TokenIssuer } from "./ports.ts";

export const TOKEN_SUBJECT = "student-registry";

export type ErrorLogger = (message: string, error: unknown) => void;

export interface SchoolServiceDeps {
  readonly students: StudentStore;
  readonly courses: CourseStore;
  readonly tokens: TokenIssuer;
  readonly registry: RutRegistry;
  readonly notifier: EnrollmentNotifier;
  readonly rules: SchoolRules;
  readonly logError?: ErrorLogger | undefined;
}

const defaultErrorLogger: ErrorLogger = (message, error) => {
  console.error(message, error);
};

export class SchoolService {
  private readonly students: StudentStore;
  private readonly courses: CourseStore;
  private readonly tokens: TokenIssuer;
  private readonly registry: RutRegistry;
  private readonly notifier: EnrollmentNotifier;
  private readonly rules: SchoolRules;
  private readonly logError: ErrorLogger;

  constructor(deps: SchoolServiceDeps) {
    this.students = deps.students;
    this.courses = deps.courses;
    this.tokens = deps.tokens;
    this.registry = deps.registry;
    this.notifier = deps.notifier;
    this.rules = deps.rules;
    this.logError = deps.logError ?? defaultErrorLogger;
  }

  async issueToken(): Promise<string> {
    return this.tokens.issueToken(TOKEN_SUBJECT);
  }

  async listStudents(page: Page): Promise<Student[]> {
    return this.students.selectStudents(page);
  }

  async readStudent(id: StudentId): Promise<Student> {
    const found = await this.students.selectStudent(id);
    if (!found) {
      throw errStudentUnknown;
    }
    return found;
  }

  // Enrolls a Student in Spec Order: Form, Course, Registry, Store, then Announce.
  async enrollStudent(draft: Student): Promise<Student> {
    const checked = checkStudentRecord(draft, this.rules);
    await this.requireCourseExists(checked.courseId);
    await this.requireRutRegistered(checked.rut);

    const saved = await this.students.insertStudent(checked);
    await this.announceSafely(saved);
    return saved;
  }

  // Rewrites a Student in Spec Order: Form, Course, Registry, Store; announces nothing.
  async rewriteStudent(draft: Student): Promise<Student> {
    const checked = checkStudentRecord(draft, this.rules);
    await this.requireCourseExists(checked.courseId);
    await this.requireRutRegistered(checked.rut);

    const saved = await this.students.updateStudent(checked);
    if (!saved) {
      throw errStudentUnknown;
    }
    return saved;
  }

  async dropStudent(id: StudentId): Promise<void> {
    const removed = await this.students.deleteStudent(id);
    if (!removed) {
      throw errStudentUnknown;
    }
  }

  async listCourses(page: Page): Promise<Course[]> {
    return this.courses.selectCourses(page);
  }

  async readCourse(id: CourseId): Promise<Course> {
    const found = await this.courses.selectCourse(id);
    if (!found) {
      throw errCourseUnknown;
    }
    return found;
  }

  async openCourse(draft: Course): Promise<Course> {
    const checked = checkCourseRecord(draft);
    return this.courses.insertCourse(checked);
  }

  private async requireCourseExists(courseId: CourseId): Promise<void> {
    const course = await this.courses.selectCourse(courseId);
    if (!course) {
      throw errCourseUnknown;
    }
  }

  private async requireRutRegistered(rut: Rut): Promise<void> {
    const known = await this.registry.confirmRut(rut);
    if (!known) {
      throw errRutUnregistered;
    }
  }

  private async announceSafely(student: Student): Promise<void> {
    try {
      await this.notifier.announceEnrollment(student);
    } catch (error: unknown) {
      this.logError(`enrollment announcement failed for student ${student.id}`, error);
    }
  }
}
