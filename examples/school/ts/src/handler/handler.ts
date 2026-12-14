// The Door: Nine Routes and Three-Beat Handlers speaking Business Language only.

import { guardedRoute, openRoute } from "../app/answers.ts";
import type { TokenIssuer } from "../app/ports.ts";
import type { SchoolService } from "../app/service.ts";
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK } from "../app/statuses.ts";
import { readCourseBody, readPageRequest, readPathNumber, readStudentBody } from "../app/validation.ts";
import { asCourseId, asStudentId } from "../school/school.ts";
import type { Libretto, Request } from "../transport/transport.ts";
import type { CourseView, StudentView, TokenView } from "../wire/wire.ts";
import {
  buildCourseDraft,
  buildNewStudentDraft,
  buildStudentDraft,
  renderCourseView,
  renderStudentView,
  renderTokenView,
} from "./crossings.ts";

export class SchoolHandler {
  private readonly service: SchoolService;

  constructor(service: SchoolService) {
    this.service = service;
  }

  async issueAccessToken(_request: Request): Promise<TokenView> {
    const token = await this.service.issueToken();
    return renderTokenView(token);
  }

  async listStudentRecords(request: Request): Promise<StudentView[]> {
    const page = readPageRequest(request);
    const students = await this.service.listStudents(page);
    return students.map(renderStudentView);
  }

  async admitStudentRecord(request: Request): Promise<StudentView> {
    const body = readStudentBody(request);
    const created = await this.service.enrollStudent(buildNewStudentDraft(body));
    return renderStudentView(created);
  }

  async showStudentRecord(request: Request): Promise<StudentView> {
    const id = asStudentId(readPathNumber(request));
    const student = await this.service.readStudent(id);
    return renderStudentView(student);
  }

  async rewriteStudentRecord(request: Request): Promise<StudentView> {
    const id = asStudentId(readPathNumber(request));
    const body = readStudentBody(request);
    const updated = await this.service.rewriteStudent(buildStudentDraft(id, body));
    return renderStudentView(updated);
  }

  async dropStudentRecord(request: Request): Promise<void> {
    const id = asStudentId(readPathNumber(request));
    await this.service.dropStudent(id);
  }

  async listCourseRecords(request: Request): Promise<CourseView[]> {
    const page = readPageRequest(request);
    const courses = await this.service.listCourses(page);
    return courses.map(renderCourseView);
  }

  async openCourseRecord(request: Request): Promise<CourseView> {
    const body = readCourseBody(request);
    const created = await this.service.openCourse(buildCourseDraft(body));
    return renderCourseView(created);
  }

  async showCourseRecord(request: Request): Promise<CourseView> {
    const id = asCourseId(readPathNumber(request));
    const course = await this.service.readCourse(id);
    return renderCourseView(course);
  }
}

// Declares the Nine School Routes with their Happy Statuses and Auth Guard.
export function buildSchoolLibretto(service: SchoolService, tokens: TokenIssuer): Libretto {
  const api = new SchoolHandler(service);
  return [
    { method: "POST", pattern: "/token", handle: openRoute(HTTP_CREATED, (req) => api.issueAccessToken(req)) },
    { method: "GET", pattern: "/students", handle: guardedRoute(tokens, HTTP_OK, (req) => api.listStudentRecords(req)) },
    { method: "POST", pattern: "/students", handle: guardedRoute(tokens, HTTP_CREATED, (req) => api.admitStudentRecord(req)) },
    { method: "GET", pattern: "/students/{id}", handle: guardedRoute(tokens, HTTP_OK, (req) => api.showStudentRecord(req)) },
    { method: "PUT", pattern: "/students/{id}", handle: guardedRoute(tokens, HTTP_OK, (req) => api.rewriteStudentRecord(req)) },
    { method: "DELETE", pattern: "/students/{id}", handle: guardedRoute(tokens, HTTP_NO_CONTENT, (req) => api.dropStudentRecord(req)) },
    { method: "GET", pattern: "/courses", handle: guardedRoute(tokens, HTTP_OK, (req) => api.listCourseRecords(req)) },
    { method: "POST", pattern: "/courses", handle: guardedRoute(tokens, HTTP_CREATED, (req) => api.openCourseRecord(req)) },
    { method: "GET", pattern: "/courses/{id}", handle: guardedRoute(tokens, HTTP_OK, (req) => api.showCourseRecord(req)) },
  ];
}
