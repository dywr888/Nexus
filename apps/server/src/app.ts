import Fastify, {
  type FastifyError,
  type FastifyReply,
  type FastifyRequest,
} from "fastify";
import cors from "@fastify/cors";
import { evaluateRequest, configuredAllowedHosts } from "./security/http-guard.js";
import websocket from "@fastify/websocket";
import { createLogger, generateManagementToken, type AppConfig } from "@localbridge/shared";
import {
  LocalBridgeError,
  LocalBridgeErrorCode,
  RemoteRpcError,
} from "@localbridge/protocol";
import { initDatabase, type DatabaseConnection } from "./db/index.js";
import { TokenService } from "./db/token-service.js";
import { ConnectionService } from "./db/connection-service.js";
import { AdapterRegistry } from "./adapters/index.js";
import { RunnerRegistry } from "./runner/registry.js";
import { RunnerRpcService } from "./runner/rpc-service.js";
import { ServerProjectService } from "./runner/project-service.js";
import { healthRoutes } from "./routes/health.js";
import { statusRoutes } from "./routes/status.js";
import { runnerWsRoute } from "./routes/runner-ws.js";
import { runnersRoutes } from "./routes/runners.js";
import { projectsRoutes } from "./routes/projects.js";
import { skillsRoutes } from "./routes/skills.js";
import { intelligenceRoutes } from "./routes/intelligence.js";
import { managementRoutes } from "./routes/management.js";
import { unityRoutes } from "./routes/unity.js";
import { SERVER_VERSION } from "./version.js";
import { mcpRoutes, McpContext, McpRateLimiter } from "./mcp/index.js";
import { IntelligenceRuntime } from "./intelligence/runtime.js";
import { RelayHubService } from "./relay/relay-hub-service.js";

export interface BuildAppOptions {
  config: AppConfig;
  db?: DatabaseConnection;
  tokenService?: TokenService;
  runnerRegistry?: RunnerRegistry;
  rpcService?: RunnerRpcService;
  projectService?: ServerProjectService;
  mcpContext?: McpContext;
  rateLimiter?: McpRateLimiter;
  intelligenceRuntime?: IntelligenceRuntime;
  migrationsDir?: string;
  enableLogging?: boolean;
  managementSecret?: string;
  requireManagementAuth?: boolean;
}

export type AppInstance = ReturnType<typeof Fastify>;

export interface BuiltAppResult {
  app: AppInstance;
  db: DatabaseConnection;
  tokenService: TokenService;
  connectionService: ConnectionService;
  runnerRegistry: RunnerRegistry;
  rpcService: RunnerRpcService;
  projectService: ServerProjectService;
  mcpContext: McpContext;
  rateLimiter: McpRateLimiter;
  intelligenceRuntime: IntelligenceRuntime;
  managementSecret: string;
}

export async function buildApp(
  options: BuildAppOptions
): Promise<BuiltAppResult> {
  const { config, migrationsDir, enableLogging = true } = options;

  const logger = createLogger({
    level: enableLogging ? config.logging.level : "silent",
    pretty: config.logging.pretty,
  });

  const app = Fastify({
    loggerInstance: logger,
    disableRequestLogging: !enableLogging,
    bodyLimit: 50 * 1024 * 1024,
  });

  // CORS
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        cb(null, true);
        return;
      }
      if (origin === "tauri://localhost") {
        cb(null, true);
        return;
      }
      try {
        const parsed = new URL(origin);
        if (
          (parsed.protocol === "http:" &&
            (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")) ||
          parsed.hostname === "tauri.localhost"
        ) {
          cb(null, true);
          return;
        }
      } catch {
        // invalid URL -> reject
      }
      cb(null, false);
    },
    credentials: true,
  });

  // Allow empty JSON body without throwing 400 FST_ERR_CTP_EMPTY_JSON_BODY
  app.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (_req, body, done) => {
      const trimmed = typeof body === "string" ? body.trim() : "";
      if (!trimmed) {
        done(null, null);
        return;
      }
      try {
        done(null, JSON.parse(trimmed));
      } catch (err: any) {
        err.statusCode = 400;
        done(err, undefined);
      }
    }
  );

  const ALLOWED_REMOTE_ORIGINS = ["chatgpt.com", "chat.openai.com", "aistudio.google.com", "deepseek.com"];

  app.addHook("onRequest", async (request, reply) => {
    // Host (DNS rebinding) and browser-origin guard, every method. See ./security/http-guard.ts.
    const guard = evaluateRequest({
      method: request.method,
      host: request.headers["host"] as string | undefined,
      origin: request.headers["origin"] as string | undefined,
      referer: request.headers["referer"] as string | undefined,
      secFetchSite: request.headers["sec-fetch-site"] as string | undefined,
      secFetchMode: request.headers["sec-fetch-mode"] as string | undefined,
      allowedHosts: configuredAllowedHosts(),
    });
    if (!guard.allow) {
      // Keep the Core Server's established error code for browser-origin rejections.
      const code = guard.code === "ORIGIN_NOT_TRUSTED" ? "BROWSER_CROSS_ORIGIN_FORBIDDEN" : guard.code;
      reply.status(guard.status).send({ error: guard.message, code });
      return reply;
    }

    const host = String(request.headers["host"] || "").toLowerCase();
    const isRemoteHost =
      Boolean(request.headers["cf-connecting-ip"] || request.headers["x-forwarded-host"] || request.headers["x-forwarded-for"]) ||
      (host !== "" && !host.startsWith("127.0.0.1") && !host.startsWith("localhost") && !host.startsWith("[::1]"));

    if (isRemoteHost) {
      const userAgent = String(request.headers["user-agent"] || "").toLowerCase();
      const origin = String(request.headers["origin"] || "").toLowerCase();
      const referer = String(request.headers["referer"] || "").toLowerCase();
      const hostMatches = (raw: string) => {
        if (!raw) return false;
        try {
          const h = new URL(raw).hostname;
          return ALLOWED_REMOTE_ORIGINS.some((domain) => h === domain || h.endsWith("." + domain));
        } catch {
          return false;
        }
      };
      const isAllowedOrigin = hostMatches(origin) || hostMatches(referer);
      const isAllowedConnector =
        origin === "" &&
        referer === "" &&
        (userAgent.includes("openai") || userAgent.includes("chatgpt") || userAgent.includes("oai-"));

      if (!isAllowedOrigin && !isAllowedConnector) {
        reply.status(403).send({
          error: "Forbidden: Unsupported transport origin",
          code: "ORIGIN_NOT_ALLOWED",
        });
        return reply;
      }
    }

    // Transparently rewrite root extension and management routes to /api
    if (request.raw.url) {
      if (request.raw.url.startsWith("/extensions/")) {
        request.raw.url = "/api" + request.raw.url;
      } else if (request.raw.url.startsWith("/management/")) {
        request.raw.url = "/api" + request.raw.url;
      } else if (request.raw.url.startsWith("/conversations/")) {
        request.raw.url = "/api" + request.raw.url;
      }
    }

    const rawUrl = request.raw.url || "";
    const pathname = rawUrl.split("?")[0] || "";
    const isProtectedManagementRoute =
      pathname.startsWith("/api/management") ||
      pathname.startsWith("/api/intelligence") ||
      pathname.startsWith("/api/tokens") ||
      pathname.startsWith("/api/approvals") ||
      pathname === "/api/emergency-stop" ||
      pathname === "/api/pause" ||
      pathname.startsWith("/api/projects") ||
      pathname.startsWith("/api/runners") ||
      pathname.startsWith("/api/skills") ||
      pathname.startsWith("/api/status");

    if (isProtectedManagementRoute) {
      const proxyHeaders = [
        "cf-connecting-ip",
        "x-forwarded-for",
        "x-real-ip",
        "forwarded",
        "x-forwarded-host",
        "x-forwarded-proto",
        "x-original-host",
        "true-client-ip",
        "fastly-client-ip",
        "cf-ray",
      ];
      for (const h of proxyHeaders) {
        if (request.headers[h]) {
          reply.status(403).send({
            error: "Forbidden: 管理接口禁止通过代理访问",
            code: "PROXY_ACCESS_FORBIDDEN",
          });
          return reply;
        }
      }
    }
  });

  // WebSocket support with transport-level maxPayload = 32 MiB (33554432 bytes)
  await app.register(websocket, {
    options: {
      maxPayload: 32 * 1024 * 1024,
    },
  });

  // SQLite database
  const db =
    options.db ?? initDatabase(config.server.dbPath, migrationsDir);

  // Services
  const tokenService = options.tokenService ?? new TokenService(db.db);
  const runnerRegistry =
    options.runnerRegistry ?? new RunnerRegistry(logger);
  const rpcService =
    options.rpcService ?? new RunnerRpcService(runnerRegistry);
  const projectService =
    options.projectService ?? new ServerProjectService(db.db, runnerRegistry);
  const intelligenceRuntime =
    options.intelligenceRuntime ??
    new IntelligenceRuntime(db.db, logger);
  const mcpContext =
    options.mcpContext ??
    new McpContext({
      projectService,
      runnerRegistry,
      rpcService,
      db: db.db,
      logger,
      intelligenceRuntime,
    });
  const rateLimiter = options.rateLimiter ?? new McpRateLimiter();

  // Startup Crash Recovery: mark orphaned running/queued jobs and active runtimes as interrupted in SQLite
  try {
    const now = Date.now();
    db.db
      .prepare(
        `UPDATE jobs SET state = 'interrupted', finished_at = ?, error_code = 'JOB_RUNNER_INTERRUPTED', error_message = 'Job was interrupted due to server restart or crash' WHERE state IN ('running', 'queued')`
      )
      .run(now);

    db.db
      .prepare(
        `UPDATE persistent_runtimes SET state = 'interrupted', stopped_at = ?, last_error_code = 'RUNTIME_SERVER_RESTARTED', last_error = 'Server restarted while runtime was active' WHERE state IN ('starting', 'running', 'stopping')`
      )
      .run(now);
  } catch (err) {
    logger.warn({ err }, "Failed to run startup crash recovery for jobs or persistent_runtimes table");
  }

  // Handle runner disconnect: mark running jobs & runtimes as interrupted, queued jobs as cancelled
  runnerRegistry.onDisconnect((runnerId: string) => {
    try {
      const now = Date.now();
      db.db
        .prepare(
          `UPDATE jobs SET state = 'interrupted', finished_at = ?, error_code = 'JOB_RUNNER_DISCONNECTED', error_message = 'Runner disconnected while job was running' WHERE runner_id = ? AND state = 'running'`
        )
        .run(now, runnerId);

      db.db
        .prepare(
          `UPDATE jobs SET state = 'cancelled', finished_at = ?, error_code = 'JOB_RUNNER_DISCONNECTED', error_message = 'Runner disconnected while job was queued' WHERE runner_id = ? AND state = 'queued'`
        )
        .run(now, runnerId);

      const projects = projectService.listProjects().filter((p) => p.runnerId === runnerId);
      for (const p of projects) {
        db.db
          .prepare(
            `UPDATE persistent_runtimes SET state = 'interrupted', stopped_at = ?, last_error_code = 'RUNTIME_RUNNER_DISCONNECTED', last_error = 'Runner disconnected while runtime was active' WHERE project_id = ? AND state IN ('starting', 'running', 'stopping')`
          )
          .run(now, p.id);
      }
    } catch (err) {
      logger.warn({ err, runnerId }, "Failed to update jobs/runtimes on runner disconnect");
    }
  });

  // Global error handler
  app.setErrorHandler(
    (error: FastifyError | Error, _request: FastifyRequest, reply: FastifyReply) => {
      if (error instanceof LocalBridgeError) {
        let status = 400;
        if (error.code === LocalBridgeErrorCode.RUNNER_OFFLINE) status = 404;
        else if (error.code === LocalBridgeErrorCode.RPC_TIMEOUT) status = 504;
        else if (error.code === LocalBridgeErrorCode.RUNNER_BUSY) status = 503;
        else if (error.code === LocalBridgeErrorCode.RUNNER_DISCONNECTED) status = 502;
        return reply.status(status).send(error.toJSON());
      }

      if (error instanceof RemoteRpcError) {
        return reply.status(502).send({
          code: LocalBridgeErrorCode.RPC_REMOTE_ERROR,
          message: error.message,
          details: { remoteCode: error.code, data: error.data },
        });
      }

      const fastifyErr = error as FastifyError;
      if (fastifyErr.validation) {
        return reply.status(400).send({
          code: LocalBridgeErrorCode.INVALID_REQUEST,
          message: fastifyErr.message,
          details: { validation: fastifyErr.validation },
        });
      }

      if (fastifyErr.statusCode) {
        return reply.status(fastifyErr.statusCode).send({
          code: fastifyErr.code ?? LocalBridgeErrorCode.INVALID_REQUEST,
          message: fastifyErr.message,
        });
      }

      app.log.error(error);
      return reply.status(500).send({
        code: LocalBridgeErrorCode.INTERNAL_ERROR,
        message: "An internal server error occurred",
      });
    }
  );

  const managementSecret =
    options.managementSecret ?? generateManagementToken();
  const requireManagementAuth = options.requireManagementAuth ?? false;

  // Register REST API routes
  await app.register(healthRoutes);
  await app.register(statusRoutes, {
    prefix: "/api",
    version: SERVER_VERSION,
    getRunnersConnected: () => runnerRegistry.count(),
    isMcpActive: () => !mcpContext.isPaused(),
    tokenService,
    managementSecret,
    requireManagementAuth,
  });
  await app.register(runnersRoutes, {
    prefix: "/api",
    runnerRegistry,
    rpcService,
    tokenService,
    managementSecret,
    requireManagementAuth,
  });
  await app.register(projectsRoutes, {
    prefix: "/api",
    projectService,
    tokenService,
    managementSecret,
    requireManagementAuth,
  });
  await app.register(skillsRoutes, {
    prefix: "/api",
    mcpContext,
    tokenService,
    managementSecret,
    requireManagementAuth,
  });
  await app.register(intelligenceRoutes, {
    prefix: "/api",
    mcpContext,
    tokenService,
    managementSecret,
    requireManagementAuth,
  });
  await app.register(unityRoutes, {
    prefix: "/api",
  });
  const connectionService = new ConnectionService(db.db, tokenService);
  const adapterRegistry = new AdapterRegistry(connectionService, mcpContext);

  await app.register(managementRoutes, {
    prefix: "/api",
    tokenService,
    runnerRegistry,
    rpcService,
    projectService,
    mcpContext,
    connectionService,
    adapterRegistry,
    db: db.db,
    managementSecret,
    requireManagementAuth,
  });

  // Register WebSocket route for runner connections
  await app.register(runnerWsRoute, {
    tokenService,
    runnerRegistry,
    projectService,
    db: db.db,
    serverVersion: SERVER_VERSION,
    heartbeatIntervalMs: 15000,
  });

  // Register MCP 2026-07-28 Server Routes
  await app.register(mcpRoutes, {
    tokenService,
    mcpContext,
    rateLimiter,
    managementSecret,
    requireManagementAuth,
    allowedHosts: [
      "localhost",
      "127.0.0.1",
      "[::1]",
      "::1",
      config.server.host,
    ],
  });

  // Register Extension Bridge Pro WebSocket & REST routes
  app.get("/extension-relay", { websocket: true }, (connection: any) => {
    const relayService = RelayHubService.getInstance();
    relayService.registerClient(connection.socket || connection);
    app.log.info("Nexus Extension Bridge Pro client connected to /extension-relay");
  });

  app.get("/api/relay/status", async (_req, reply) => {
    const relayService = RelayHubService.getInstance();
    return reply.send(relayService.getStatus());
  });

  app.get("/api/relay/config", async (_req, reply) => {
    const relayService = RelayHubService.getInstance();
    return reply.send(relayService.getConfig());
  });

  app.post("/api/relay/config", async (req, reply) => {
    const relayService = RelayHubService.getInstance();
    const newConfig = req.body as any;
    if (newConfig && typeof newConfig === "object") {
      relayService.updateConfig(newConfig);
    }
    return reply.send(relayService.getConfig());
  });

  app.post("/api/relay/toggle", async (req, reply) => {
    const relayService = RelayHubService.getInstance();
    const { enabled } = (req.body as any) || {};
    if (typeof enabled === "boolean") {
      relayService.setEnabled(enabled);
    }
    return reply.send(relayService.getStatus());
  });

  // On close hook
  app.addHook("onClose", async () => {
    runnerRegistry.closeAll();
    db.close();
  });

  return {
    app,
    db,
    tokenService,
    connectionService,
    runnerRegistry,
    rpcService,
    projectService,
    mcpContext,
    rateLimiter,
    intelligenceRuntime,
    managementSecret,
  };
}
