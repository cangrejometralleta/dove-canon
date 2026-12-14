// One Office fulfilling both the RUT Registry and the Enrollment Notifier Ports.

import { readFileSync } from "node:fs";
import type { EnrollmentNotifier, RutRegistry } from "../app/ports.ts";
import { parseJsonValue } from "../codec/json.ts";
import { asRut, isRutValid } from "../school/school.ts";
import type { Rut, Student } from "../school/school.ts";

export type AnnouncementLogger = (line: string) => void;

const defaultLogger: AnnouncementLogger = (line) => {
  console.log(line);
};

export class CampusOffice implements RutRegistry, EnrollmentNotifier {
  private readonly registered: ReadonlySet<Rut>;
  private readonly logLine: AnnouncementLogger;

  constructor(registered: ReadonlySet<Rut>, logLine: AnnouncementLogger = defaultLogger) {
    this.registered = registered;
    this.logLine = logLine;
  }

  async confirmRut(rut: Rut): Promise<boolean> {
    return this.registered.has(asRut(rut.toLowerCase()));
  }

  // Announces only the Student Id, never the RUT or the Name.
  async announceEnrollment(student: Student): Promise<void> {
    this.logLine(`student ${student.id} is enrolled`);
  }
}

// Reads and Validates the JSON Array of Real RUTs once at Startup.
export function openCampusOffice(
  registryPath: string,
  logLine: AnnouncementLogger = defaultLogger,
): CampusOffice {
  const bytes = readRegistryBytes(registryPath);
  const entries = parseRegistryEntries(bytes, registryPath);
  return new CampusOffice(entries, logLine);
}

function readRegistryBytes(registryPath: string): Uint8Array {
  let bytes: Buffer;
  try {
    bytes = readFileSync(registryPath);
  } catch (error: unknown) {
    throw new Error(`cannot read registry file ${registryPath}: ${String(error)}`);
  }
  if (bytes.byteLength === 0) {
    throw new Error(`registry file ${registryPath} is empty`);
  }
  return bytes;
}

function parseRegistryEntries(bytes: Uint8Array, registryPath: string): Set<Rut> {
  let parsed;
  try {
    parsed = parseJsonValue(bytes);
  } catch (error: unknown) {
    throw new Error(`registry file ${registryPath} is not valid JSON: ${String(error)}`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`registry file ${registryPath} must hold a JSON array`);
  }

  const ruts = new Set<Rut>();
  for (let index = 0; index < parsed.length; index += 1) {
    const entry = parsed[index];
    if (typeof entry !== "string" || !isRutValid(entry)) {
      throw new Error(`registry file ${registryPath} holds an invalid RUT at index ${index}`);
    }
    ruts.add(asRut(entry.toLowerCase()));
  }
  return ruts;
}
