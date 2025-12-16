import "dotenv/config";
import type { Server } from "node:http";
import cors from "cors";
import express, {
	type NextFunction,
	type Request,
	type Response,
} from "express";
import promBundle from "express-prom-bundle";
import pinoHTTP from "pino-http";
import { initializeCollections } from "./ai/vector-store";
import { cerbos } from "./cerbos";
import { connectDB, disconnectDB, prisma } from "./db";
import { verifyJwtMiddleware } from "./jwtUtils";
import { keycloakClient } from "./keycloak/keycloak";
import log from "./logger";
import { withApiVersion } from "./middleware/versioning";
import { startRoleSync } from "./role-management/sync-roles";
import v1Routes from "./routes";
import wellKnownRoutes from "./wellKnownRoutes";

// Configuration
const PORT = Number(process.env.SERVER_PORT) || 9981;
const KEYCLOAK_USERNAME = process.env.KEYCLOAK_USERNAME;
const KEYCLOAK_PASSWORD = process.env.KEYCLOAK_PASSWORD;

if (!KEYCLOAK_USERNAME || !KEYCLOAK_PASSWORD) {
	throw new Error("Missing required environment variables");
}

// Express app setup
const app = express();

// Middleware configuration
const metricsMiddleware = promBundle({
	includeMethod: true,
	includePath: true,
	includeStatusCode: true,
	normalizePath: [["^/api/.*", "/api/#val"]],
});

// Apply middleware
app.use(
	pinoHTTP({
		logger: log,
		redact: ["req.headers.authorization", 'res.headers["set-cookie"]'],
	}),
);
app.use(metricsMiddleware);
app.use(express.json());
app.use(cors());

// Well-known endpoints (no authentication required)
app.use(wellKnownRoutes);

// API Routes (authentication required)
// Mount versioned API at /api/v1
app.use(
	"/api/v1",
	verifyJwtMiddleware,
	withApiVersion({ fixedVersion: "v1" }),
	v1Routes,
);

// Legacy mount for backward compatibility with deprecation headers
app.use(
	"/api",
	verifyJwtMiddleware,
	withApiVersion({ deprecateLegacyPath: true }),
	v1Routes,
);

// Health check endpoint
app.get("/health", async (_req: Request, res: Response) => {
	try {
		await Promise.all([prisma.$queryRaw`SELECT 1`, cerbos.serverInfo()]);
		res.json({ status: "ok" });
	} catch (error) {
		log.error(error, "Health check failed");
		res.status(503).json({
			status: "degraded",
			error: error instanceof Error ? error.message : "Unknown error",
		});
	}
});

// Error handling middleware
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
	log.error(err, "Unhandled error");

	res.status(500).json({
		error: "Internal server error",
		message: process.env.NODE_ENV === "development" ? err.message : undefined,
	});
});

let server: Server | null = null;

// Graceful shutdown handler
const gracefulShutdown = async (signal: string) => {
	log.info(`${signal} received. Starting graceful shutdown`);

	try {
		await Promise.all([
			disconnectDB(),
			new Promise((resolve) => server?.close(resolve)),
		]);
		log.info("Graceful shutdown completed");
		process.exit(0);
	} catch (error) {
		log.error(error, "Error during graceful shutdown");
		process.exit(1);
	}
};

// Server startup
const startServer = async () => {
	try {
		await connectDB();
		await keycloakClient.authenticate(KEYCLOAK_USERNAME, KEYCLOAK_PASSWORD);
		await initializeCollections();
		startRoleSync();

		server = app.listen(PORT, () => {
			log.info(`Server is running on port ${PORT}`);
		});

		// Handle graceful shutdown
		process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
		process.on("SIGINT", () => gracefulShutdown("SIGINT"));

		return server;
	} catch (error) {
		console.error(error);
		log.error(error, "Failed to start server");
		throw error;
	}
};

// Start server with proper error handling
if (require.main === module) {
	startServer().catch((error) => {
		log.error("Startup failed", error);
		process.exit(1);
	});
}

process.on("unhandledRejection", (reason: string, p: Promise<unknown>) => {
	log.error(p, "Unhandled Rejection at:", reason);
});

process.on("uncaughtException", (err, origin) => {
	log.error(`Caught exception: ${err}\n` + `Exception origin: ${origin}`);
});

export default app;
