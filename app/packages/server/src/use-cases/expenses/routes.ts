import { openai } from "@ai-sdk/openai";
import type {
	ExpenseCreateRequest,
	ExpenseUpdateRequest,
} from "@cerbos-hub-demo/shared";
import {
	ExpenseCreateSchema,
	ExpenseUpdateSchema,
} from "@cerbos-hub-demo/shared";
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
import { addExpense } from "./addExpense";
import { approveExpense } from "./approveExpense";
import { deleteExpense } from "./deleteExpense";
import { getExpense } from "./getExpense";
import { getExpenses } from "./getExpenses";
import { expensesMcpRouter } from "./mcp";
import { rejectExpense } from "./rejectExpense";
import { updateExpense } from "./updateExpense";

const MCP_BASE_URL = process.env.MCP_HOST || "http://localhost:9980/api";

import { randomUUID } from "node:crypto";
import { experimental_createMCPClient as createMCPClient } from "@ai-sdk/mcp";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const expensesRouter = Router();

// Mount MCP endpoint
expensesRouter.use("/mcp", verifyMCPJwtMiddleware, expensesMcpRouter);

// Chat endpoints
expensesRouter.post("/ai", async (req, res) => {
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

	const url = new URL(`${MCP_BASE_URL}/v1/expenses/mcp`);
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

expensesRouter.get("/", async (req, res) => {
	const expenses = await getExpenses({
		user: req.user,
		scope: req.scope,
	});
	res.json(expenses);
});

expensesRouter.get("/:id", async (req, res) => {
	try {
		const result = await getExpense({
			id: req.params.id,
			user: req.user,
			scope: req.scope,
		});
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Expense not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

expensesRouter.post("/", async (req, res) => {
	try {
		const data = ExpenseCreateSchema.parse(req.body) as ExpenseCreateRequest;
		const result = await addExpense(data, req.user, req.scope);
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

expensesRouter.patch("/:id", async (req, res) => {
	try {
		const data = stripUndefined(
			ExpenseUpdateSchema.parse(req.body),
		) as ExpenseUpdateRequest;
		const result = await updateExpense(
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
			const status = error.message === "Expense not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

expensesRouter.post("/:id/approve", async (req, res) => {
	try {
		const result = await approveExpense(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Expense not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

expensesRouter.post("/:id/reject", async (req, res) => {
	try {
		const result = await rejectExpense(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Expense not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

expensesRouter.delete("/:id", async (req, res) => {
	try {
		const result = await deleteExpense(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Expense not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

export default expensesRouter;
