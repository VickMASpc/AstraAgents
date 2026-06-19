import { createServer, type Server } from "node:http";

import { DEFAULT_HTTP_HOST, DEFAULT_STATUS_ROUTE, HEALTH_ROUTE } from "../config/constants.js";
import type { Env } from "../config/env.js";
import type { AppLogger } from "../observability/logger.js";

export interface StatusServerHandle {
  readonly close: () => Promise<void>;
}

export function startStatusServer(env: Env, logger: AppLogger, startedAt: Date): StatusServerHandle {
  const server: Server = createServer((request, response) => {
    const url = request.url ?? DEFAULT_STATUS_ROUTE;

    if (url === HEALTH_ROUTE) {
      const payload = {
        ok: true,
        service: env.BOT_NAME,
        uptimeSeconds: Math.floor((Date.now() - startedAt.getTime()) / 1000)
      };
      response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      response.end(JSON.stringify(payload));
      return;
    }

    if (url === DEFAULT_STATUS_ROUTE) {
      const payload = {
        name: env.BOT_NAME,
        status: "running"
      };
      response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      response.end(JSON.stringify(payload));
      return;
    }

    response.writeHead(404, { "content-type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ ok: false, error: "Not found" }));
  });

  server.listen(env.PORT, DEFAULT_HTTP_HOST, () => {
    logger.info("Status server started", { port: env.PORT });
  });

  return {
    close: async () =>
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      })
  };
}
