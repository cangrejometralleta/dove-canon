// Composition Root for Container and Socket Runtimes (stdlib and express).

import { resolve } from "node:path";
import { openCampusOffice } from "./src/campus/office.ts";
import { composeSchool } from "./src/compose.ts";
import { ExpressServer } from "./src/serving/express/express-server.ts";
import { StdlibServer } from "./src/serving/stdlib.ts";
import { loadSchoolSettings } from "./src/settings/school-config.ts";
import { openSchoolStore } from "./src/store/school-store.ts";
import { AccessTokens } from "./src/tokens/access-tokens.ts";
import type { Server } from "./src/transport/transport.ts";

const SUPPORTED_ADAPTERS = ["stdlib", "express"] as const;

function selectServerAdapter(name: string): Server {
  if (name === "express") {
    return new ExpressServer();
  }
  return new StdlibServer();
}

async function runMain(): Promise<void> {
  const dataRoot = resolve(import.meta.dirname, "..");
  const settings = loadSchoolSettings({
    dataRoot,
    workingDir: process.cwd(),
    env: process.env,
    allowedAdapters: SUPPORTED_ADAPTERS,
  });

  const office = openCampusOffice(settings.registryPath);
  const store = openSchoolStore(settings.databasePath);
  const tokens = new AccessTokens(settings.tokenSecret, settings.tokenLifeSeconds);

  const libretto = composeSchool({
    students: store,
    courses: store,
    tokens,
    registry: office,
    notifier: office,
    rules: settings.rules,
  });

  const server = selectServerAdapter(settings.serverAdapter);
  const running = await server.start(`0.0.0.0:${settings.port}`, libretto);
  console.log(`School listening on http://${running.address} (${settings.serverAdapter}, ${settings.appEnv})`);

  const shutdown = (): void => {
    void running.close().finally(() => {
      store.close();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

runMain().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`School failed to start: ${message}`);
  process.exit(1);
});
