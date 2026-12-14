// Express 5 Server Adapter: the only File in this Codebase that Imports express.

import { createServer } from "node:http";
import express from "express";
import type { Libretto, Running, Server } from "../../transport/transport.ts";
import { dispatchRequest } from "../dispatch.ts";
import {
  formatBoundAddress,
  parseListenAddress,
  readNodeRequest,
  writeNodeResponse,
} from "../reading.ts";

export class ExpressServer implements Server {
  async start(address: string, routes: Libretto): Promise<Running> {
    const target = parseListenAddress(address);
    const app = express();
    app.disable("x-powered-by");

    app.use((req, res) => {
      void readNodeRequest(req, req.originalUrl)
        .then((transportRequest) => dispatchRequest(routes, transportRequest))
        .then((response) => writeNodeResponse(res, response));
    });

    const server = createServer(app);
    await new Promise<void>((resolveListen, rejectListen) => {
      server.once("error", rejectListen);
      server.listen(target.port, target.host, () => {
        server.off("error", rejectListen);
        resolveListen();
      });
    });

    return {
      address: formatBoundAddress(server.address()),
      close: () =>
        new Promise<void>((resolveClose, rejectClose) => {
          server.close((error) => {
            if (error) rejectClose(error);
            else resolveClose();
          });
          server.closeAllConnections();
        }),
    };
  }
}
