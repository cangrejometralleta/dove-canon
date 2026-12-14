// Controlled Failures carrying their Kind and Reason, free of HTTP Numbers.

export const FaultKinds = {
  Invalid: "invalid",
  Unauthorized: "unauthorized",
  NotFound: "not_found",
  Conflict: "conflict",
  Unprocessable: "unprocessable",
  Unavailable: "unavailable",
} as const;

export type FaultKind = (typeof FaultKinds)[keyof typeof FaultKinds];

export class Fault extends Error {
  readonly kind: FaultKind;

  constructor(kind: FaultKind, reason: string) {
    super(reason);
    this.name = "Fault";
    this.kind = kind;
  }
}

export function createFault(kind: FaultKind, reason: string): Fault {
  return new Fault(kind, reason);
}

export function isFault(error: unknown): error is Fault {
  return error instanceof Fault;
}

export const errPageInvalid = createFault(FaultKinds.Invalid, "page or size is not valid");
export const errBodyBroken = createFault(FaultKinds.Invalid, "body is not valid JSON");
export const errPathBroken = createFault(FaultKinds.Invalid, "path Holds no valid Identity");
export const errTokenInvalid = createFault(FaultKinds.Unauthorized, "token is Invalid or Expired");
export const errRouteUnknown = createFault(FaultKinds.NotFound, "route not Found");
