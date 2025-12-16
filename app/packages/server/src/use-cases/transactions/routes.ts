import { randomUUID } from "node:crypto";
import { experimental_createMCPClient as createMCPClient } from "@ai-sdk/mcp";
import { openai } from "@ai-sdk/openai";
import type {
	TransactionCreateRequest,
	TransactionUpdateRequest,
} from "@cerbos-hub-demo/shared";
import {
	TransactionCreateSchema,
	TransactionUpdateSchema,
} from "@cerbos-hub-demo/shared";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
	convertToModelMessages,
	stepCountIs,
	streamText,
	type UIMessage,
} from "ai";
import { Router } from "express";
import { AI_ENABLED } from "../../ai/openai";
import { AuthorizationError } from "../../cerbos";
import { verifyMCPJwtMiddleware } from "../../jwtUtils";
import { stripUndefined } from "../../validation";
import { addTransaction } from "./addTransaction";
import { approveTransaction } from "./approveTransaction";
import { deleteTransaction } from "./deleteTransaction";
import { getTransaction } from "./getTransaction";
import { getTransactions } from "./getTransactions";
import { transactionsMcpRouter } from "./mcp";
import { rejectTransaction } from "./rejectTransaction";
import { updateTransaction } from "./updateTransaction";

const MCP_BASE_URL = process.env.MCP_HOST || "http://localhost:9980/api";

const transactionsRouter = Router();

// Mount MCP endpoint
transactionsRouter.use("/mcp", verifyMCPJwtMiddleware, transactionsMcpRouter);

// Chat endpoints
transactionsRouter.post("/ai", async (req, res) => {
	if (!AI_ENABLED) {
		// Return a proper AI SDK response format for disabled state
		res.setHeader("Content-Type", "text/plain; charset=utf-8");
		res.setHeader("X-Vercel-AI-Data-Stream", "true");
		// Send the message in the AI SDK streaming format
		const message = {
			type: "assistant",
			content: [
				{
					type: "text",
					text: "AI features are currently disabled. Please configure the OPENAI_API_KEY environment variable to enable AI assistance.",
				},
			],
		};
		res.write(`0:${JSON.stringify(message)}\n`);
		res.end();
		return;
	}

	const { messages }: { messages: UIMessage[] } = await req.body;

	const url = new URL(`${MCP_BASE_URL}/v1/transactions/mcp`);
	const sessionId = randomUUID();
	const mcpClient = await createMCPClient({
		transport: new StreamableHTTPClientTransport(url, {
			sessionId,
			requestInit: {
				headers: {
					Authorization: `Bearer ${req.token}`,
					"x-organization": req.scope,
				},
			},
		}),
	});

	const tools = await mcpClient.tools();

	const result = streamText({
		model: openai("gpt-4o"),
		messages: convertToModelMessages(messages),
		tools,
		stopWhen: stepCountIs(20),
		onFinish: async () => {
			await mcpClient.close();
		},
	});

	result.pipeUIMessageStreamToResponse(res, {
		sendReasoning: true,
		sendSources: true,
	});
});

transactionsRouter.get("/", async (req, res) => {
	const transactions = await getTransactions({
		user: req.user,
		scope: req.scope,
	});
	res.json(transactions);
});

transactionsRouter.get("/:id", async (req, res) => {
	try {
		const result = await getTransaction(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Transaction not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

transactionsRouter.post("/", async (req, res) => {
	try {
		const data = TransactionCreateSchema.parse(
			req.body,
		) as TransactionCreateRequest;
		const result = await addTransaction(data, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			res.status(500).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

transactionsRouter.patch("/:id", async (req, res) => {
	try {
		const data = stripUndefined(
			TransactionUpdateSchema.parse(req.body),
		) as TransactionUpdateRequest;
		const result = await updateTransaction(
			req.params.id,
			data,
			req.user,
			req.scope,
		);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Transaction not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

transactionsRouter.post("/:id/approve", async (req, res) => {
	try {
		const result = await approveTransaction(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Transaction not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

transactionsRouter.post("/:id/reject", async (req, res) => {
	try {
		const result = await rejectTransaction(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Transaction not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

transactionsRouter.delete("/:id", async (req, res) => {
	try {
		const result = await deleteTransaction(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Transaction not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

export default transactionsRouter;
