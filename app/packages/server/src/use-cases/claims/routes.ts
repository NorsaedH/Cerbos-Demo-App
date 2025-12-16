import { randomUUID } from "node:crypto";
import { experimental_createMCPClient as createMCPClient } from "@ai-sdk/mcp";
import { openai } from "@ai-sdk/openai";
import type {
	ClaimCreateRequest,
	ClaimUpdateRequest,
} from "@cerbos-hub-demo/shared";
import { ClaimCreateSchema, ClaimUpdateSchema } from "@cerbos-hub-demo/shared";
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
import { addClaim } from "./addClaim";
import { approveClaim } from "./approveClaim";
import { deleteClaim } from "./deleteClaim";
import { getClaim } from "./getClaim";
import { getClaims } from "./getClaims";
import { claimsMcpRouter } from "./mcp";
import { rejectClaim } from "./rejectClaim";
import { updateClaim } from "./updateClaim";

const MCP_BASE_URL = process.env.MCP_HOST || "http://localhost:9980/api";

const claimsRouter = Router();

// Mount MCP endpoint
claimsRouter.use("/mcp", verifyMCPJwtMiddleware, claimsMcpRouter);

// Chat endpoints
claimsRouter.post("/ai", async (req, res) => {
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

	const url = new URL(`${MCP_BASE_URL}/v1/claims/mcp`);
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

claimsRouter.get("/", async (req, res) => {
	const claims = await getClaims({
		user: req.user,
		scope: req.scope,
	});
	res.json(claims);
});

claimsRouter.get("/:id", async (req, res) => {
	try {
		const result = await getClaim(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Claim not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

claimsRouter.post("/", async (req, res) => {
	try {
		const data = ClaimCreateSchema.parse(req.body) as ClaimCreateRequest;
		const result = await addClaim(data, req.user, req.scope);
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

claimsRouter.patch("/:id", async (req, res) => {
	try {
		const data = stripUndefined(
			ClaimUpdateSchema.parse(req.body),
		) as ClaimUpdateRequest;
		const result = await updateClaim(req.params.id, data, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Claim not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

claimsRouter.post("/:id/approve", async (req, res) => {
	try {
		const result = await approveClaim(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Claim not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

claimsRouter.post("/:id/reject", async (req, res) => {
	try {
		const result = await rejectClaim(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Claim not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

claimsRouter.delete("/:id", async (req, res) => {
	try {
		const result = await deleteClaim(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Claim not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

export default claimsRouter;
