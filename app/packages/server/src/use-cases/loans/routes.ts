import { randomUUID } from "node:crypto";
import { experimental_createMCPClient as createMCPClient } from "@ai-sdk/mcp";
import { openai } from "@ai-sdk/openai";
import type {
	LoanCreateRequest,
	LoanUpdateRequest,
} from "@cerbos-hub-demo/shared";
import { LoanCreateSchema, LoanUpdateSchema } from "@cerbos-hub-demo/shared";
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
import { addLoan } from "./addLoan";
import { approveLoan } from "./approveLoan";
import { deleteLoan } from "./deleteLoan";
import { getLoan } from "./getLoan";
import { getLoans } from "./getLoans";
import { loansMcpRouter } from "./mcp";
import { rejectLoan } from "./rejectLoan";
import { updateLoan } from "./updateLoan";

const MCP_BASE_URL = process.env.MCP_HOST || "http://localhost:9980/api";

const loansRouter = Router();

// Mount MCP endpoint
loansRouter.use("/mcp", verifyMCPJwtMiddleware, loansMcpRouter);

// Chat endpoints
loansRouter.post("/ai", async (req, res) => {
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

	const url = new URL(`${MCP_BASE_URL}/v1/loans/mcp`);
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

loansRouter.get("/", async (req, res) => {
	const loans = await getLoans({
		user: req.user,
		scope: req.scope,
	});
	res.json(loans);
});

loansRouter.get("/:id", async (req, res) => {
	try {
		const result = await getLoan(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Loan not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

loansRouter.post("/", async (req, res) => {
	try {
		const data = LoanCreateSchema.parse(req.body) as LoanCreateRequest;
		const result = await addLoan(data, req.user, req.scope);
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

loansRouter.patch("/:id", async (req, res) => {
	try {
		const data = stripUndefined(
			LoanUpdateSchema.parse(req.body),
		) as LoanUpdateRequest;
		const result = await updateLoan(req.params.id, data, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Loan not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

loansRouter.post("/:id/approve", async (req, res) => {
	try {
		const result = await approveLoan(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Loan not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

loansRouter.post("/:id/reject", async (req, res) => {
	try {
		const result = await rejectLoan(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Loan not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

loansRouter.delete("/:id", async (req, res) => {
	try {
		const result = await deleteLoan(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Loan not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

export default loansRouter;
