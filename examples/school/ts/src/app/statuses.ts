// The Single Status Mapping Table: turns any Fault into its HTTP Status.

import { FaultKinds, isFault } from "../faults/faults.ts";
import type { FaultKind } from "../faults/faults.ts";

export const HTTP_OK = 200;
export const HTTP_CREATED = 201;
export const HTTP_NO_CONTENT = 204;
export const HTTP_BAD_REQUEST = 400;
export const HTTP_UNAUTHORIZED = 401;
export const HTTP_NOT_FOUND = 404;
export const HTTP_CONFLICT = 409;
export const HTTP_UNPROCESSABLE = 422;
export const HTTP_INTERNAL_ERROR = 500;
export const HTTP_SERVICE_UNAVAILABLE = 503;

const INTERNAL_ERROR_REASON = "internal error";

const FAULT_STATUS_BY_KIND: Readonly<Record<FaultKind, number>> = {
  [FaultKinds.Invalid]: HTTP_BAD_REQUEST,
  [FaultKinds.Unauthorized]: HTTP_UNAUTHORIZED,
  [FaultKinds.NotFound]: HTTP_NOT_FOUND,
  [FaultKinds.Conflict]: HTTP_CONFLICT,
  [FaultKinds.Unprocessable]: HTTP_UNPROCESSABLE,
  [FaultKinds.Unavailable]: HTTP_SERVICE_UNAVAILABLE,
};

// Translates a Controlled Fault into its HTTP Status; anything else Answers 500.
export function readFaultStatus(error: unknown): number {
  if (!isFault(error)) {
    return HTTP_INTERNAL_ERROR;
  }
  return FAULT_STATUS_BY_KIND[error.kind];
}

// Exposes only a Controlled Fault's Reason; never leaks Driver Messages.
export function readFailureReason(error: unknown): string {
  if (!isFault(error)) {
    return INTERNAL_ERROR_REASON;
  }
  return error.message;
}
