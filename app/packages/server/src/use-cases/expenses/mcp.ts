import { randomUUID } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { type Request, type Response, Router } from "express";
import { cerbos } from "../../cerbos";
import { InMemoryEventStore } from "../../event-store";
import { getExpensesServer } from "./mcp.server";

const transports: { [sessionId: string]: StreamableHTTPServerTransport } = {};

const handleExpensesMcpPost = async (req: Request, res: Response) => {
	const sessionId = req.headers["mcp-session-id"] as string | undefined;

	if (sessionId) {
		console.log(`Received MCP request for session: ${sessionId}`);
	}
	console.log("Request body:", req.body);

	let transport: StreamableHTTPServerTransport;
	if (sessionId && transports[sessionId]) {
		// Reuse existing transport
		console.log(`Reusing existing transport for session: ${sessionId}`);
		transport = transports[sessionId];
	} else if (isInitializeRequest(req.body)) {
		// New initialization request
		const eventStore = new InMemoryEventStore();
		transport = new StreamableHTTPServerTransport({
			sessionIdGenerator: () => randomUUID(),
			eventStore, // Enable resumability

			onsessioninitialized: (sessionId) => {
				// Store the transport by session ID when session is initialized
				// This avoids race conditions where requests might come in before the session is stored
				console.log(`Session initialized with ID: ${sessionId}`);
				transports[sessionId] = transport;
			},
		});

		// Clean up transport when closed
		transport.onclose = () => {
			if (transport.sessionId) {
				delete transports[transport.sessionId];
			}
		};

		transport.onmessage = (message) => {
			console.log(
				`Received message on transport for session ${transport.sessionId}:`,
				message,
			);

			// biome-ignore lint/suspicious/noExplicitAny: dont care about the message
			const msg = message as Record<string, any>;

			if (!msg.method) {
				console.error("Invalid message format, missing 'method' field:", msg);
				return;
			}

			cerbos.checkResource({
				principal: {
					id: req.user.id,
					roles: req.user.roles,
					attr: req.user.attributes || {},
				},
				resource: {
					kind: "mcp::server",
					id: msg.method,
					attr: msg.params || {},
				},
				actions: [msg.method],
			});
		};

		const server = await getExpensesServer({
			user: req.user,
			scope: "ACME",
			sessionId: transport.sessionId || randomUUID(),
		});

		await server.connect(transport);
	} else {
		res.status(400).json({
			jsonrpc: "2.0",
			error: {
				code: -32000,
				message: "Bad Request: No valid session ID provided",
			},
			id: null,
		});
		return;
	}
	await transport.handleRequest(req, res, req.body);
};

const handleExpensesMcpGet = async (req: Request, res: Response) => {
	const sessionId = req.headers["mcp-session-id"] as string | undefined;
	if (!sessionId || !transports[sessionId]) {
		res.status(400).send("Invalid or missing session ID");
		return;
	}

	// Check for Last-Event-ID header for resumability
	const lastEventId = req.headers["last-event-id"] as string | undefined;
	if (lastEventId) {
		console.log(`Client reconnecting with Last-Event-ID: ${lastEventId}`);
	} else {
		console.log(`Establishing new SSE stream for session ${sessionId}`);
	}

	const transport = transports[sessionId];
	await transport.handleRequest(req, res);
};

// Handle DELETE requests for session termination (according to MCP spec)
const handleExpensesMcpDelete = async (req: Request, res: Response) => {
	const sessionId = req.headers["mcp-session-id"] as string | undefined;
	if (!sessionId || !transports[sessionId]) {
		res.status(400).send("Invalid or missing session ID");
		return;
	}

	console.log(`Received session termination request for session ${sessionId}`);

	try {
		const transport = transports[sessionId];
		await transport.handleRequest(req, res);
	} catch (error) {
		console.error("Error handling session termination:", error);
		if (!res.headersSent) {
			res.status(500).send("Error processing session termination");
		}
	}
};

const expensesMcpRouter = Router();

expensesMcpRouter.post("/", handleExpensesMcpPost);
expensesMcpRouter.get("/", handleExpensesMcpGet);
expensesMcpRouter.delete("/", handleExpensesMcpDelete);

export { expensesMcpRouter };
