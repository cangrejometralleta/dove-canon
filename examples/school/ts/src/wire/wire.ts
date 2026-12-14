// Wire Shapes: everything a Client Sends or Receives over JSON.

export interface StudentBody {
  readonly rut: string;
  readonly name: string;
  readonly age: bigint;
  readonly courseId: bigint;
}

export interface StudentView {
  readonly id: bigint;
  readonly rut: string;
  readonly name: string;
  readonly age: bigint;
  readonly courseId: bigint;
}

export interface CourseBody {
  readonly code: string;
  readonly name: string;
}

export interface CourseView {
  readonly id: bigint;
  readonly code: string;
  readonly name: string;
}

export interface TokenView {
  readonly token: string;
}

export interface FailureView {
  readonly error: string;
}
