// Node Standard Library HTTP Server Adapter.

import { createServer } from "node:http";
import type { Libretto, Running, Server } from "../transport/transport.ts";
import { dispatchRequest } from "./dispatch.ts";
import {
  formatBoundAddress,
  parseListenAddress,
  readNodeRequest,
  writeNodeResponse,
} from "./reading.ts";

export class StdlibServer implements Server {
  async start(address: string, routes: Libretto): Promise<Running> {
    const target = parseListenAddress(address);
    const server = createServer((req, res) => {
      void readNodeRequest(req)
        .then((transportRequest) => dispatchRequest(routes, transportRequest))
        .then((response) => writeNodeResponse(res, response));
    });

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
