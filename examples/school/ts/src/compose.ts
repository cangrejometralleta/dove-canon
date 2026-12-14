// Pure Explicit Dependency Injection: wires Ports into the Nine-Route Libretto.

import { SchoolService } from "./app/service.ts";
import type { SchoolServiceDeps } from "./app/service.ts";
import { buildSchoolLibretto } from "./handler/handler.ts";
import type { Libretto } from "./transport/transport.ts";

export type SchoolDependencies = SchoolServiceDeps;

// Builds the School Libretto from Explicit Ports with zero Runtime or Vendor Imports.
export function composeSchool(dependencies: SchoolDependencies): Libretto {
  const service = new SchoolService(dependencies);
  return buildSchoolLibretto(service, dependencies.tokens);
}
