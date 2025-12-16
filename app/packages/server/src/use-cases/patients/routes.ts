import { randomUUID } from "node:crypto";
import { experimental_createMCPClient as createMCPClient } from "@ai-sdk/mcp";
import { openai } from "@ai-sdk/openai";
import type {
	PatientCreateRequest,
	PatientUpdateRequest,
} from "@cerbos-hub-demo/shared";
import {
	PatientCreateSchema,
	PatientUpdateSchema,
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
import { addPatient } from "./addPatient";
import { deletePatient } from "./deletePatient";
import { dischargePatient } from "./dischargePatient";
import { getPatient } from "./getPatient";
import { getPatients } from "./getPatients";
import { patientsMcpRouter } from "./mcp";
import { updatePatient } from "./updatePatient";

const MCP_BASE_URL = process.env.MCP_HOST || "http://localhost:9980/api";

const patientsRouter = Router();

// Mount MCP endpoint
patientsRouter.use("/mcp", verifyMCPJwtMiddleware, patientsMcpRouter);

// Chat endpoints
patientsRouter.post("/ai", async (req, res) => {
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

	const url = new URL(`${MCP_BASE_URL}/v1/patients/mcp`);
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

patientsRouter.get("/", async (req, res) => {
	const patients = await getPatients({
		user: req.user,
		scope: req.scope,
	});
	res.json(patients);
});

patientsRouter.get("/:id", async (req, res) => {
	try {
		const result = await getPatient(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Patient not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

patientsRouter.post("/", async (req, res) => {
	try {
		const data = PatientCreateSchema.parse(req.body) as PatientCreateRequest;
		const result = await addPatient(data, req.user, req.scope);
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

patientsRouter.patch("/:id", async (req, res) => {
	try {
		const data = stripUndefined(
			PatientUpdateSchema.parse(req.body),
		) as PatientUpdateRequest;
		const result = await updatePatient(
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
			const status = error.message === "Patient not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

patientsRouter.post("/:id/discharge", async (req, res) => {
	try {
		const result = await dischargePatient(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Patient not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

patientsRouter.delete("/:id", async (req, res) => {
	try {
		const result = await deletePatient(req.params.id, req.user, req.scope);
		res.json(result);
	} catch (error) {
		if (error instanceof AuthorizationError) {
			res.status(403).json({ error: error.message });
		} else if (error instanceof Error) {
			const status = error.message === "Patient not found" ? 404 : 500;
			res.status(status).json({ error: error.message });
		} else {
			res.status(500).json({ error: "Internal server error" });
		}
	}
});

export default patientsRouter;
