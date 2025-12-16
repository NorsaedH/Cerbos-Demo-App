import "dotenv/config";

import {
	DiagConsoleLogger,
	DiagLogLevel,
	diag,
	trace,
} from "@opentelemetry/api";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-grpc";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { instrumentations } from "./instrumentations"; // must be imported before OpenTelemetry

diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.INFO);

const SERVICE_NAME = "cerbfinance";
const OTLP_ENDPOINT = process.env.OTLP_ENDPOINT;

// Only create the exporter if OTLP_ENDPOINT is defined
let sdk: NodeSDK;

if (OTLP_ENDPOINT) {
	const exporter = new OTLPTraceExporter({
		url: OTLP_ENDPOINT,
	});

	sdk = new NodeSDK({
		instrumentations,
		serviceName: SERVICE_NAME,
		traceExporter: exporter,
	});

	sdk.start();
} else {
	// Create SDK without the trace exporter
	sdk = new NodeSDK({
		instrumentations,
		serviceName: SERVICE_NAME,
	});
}

// Graceful shutdown
const shutdownGracefully = async (signal: string) => {
	console.log(`Received ${signal}. Shutting down OpenTelemetry SDK.`);
	try {
		await sdk.shutdown();
		console.log("OpenTelemetry SDK shut down successfully.");
	} catch (error) {
		console.error("Error shutting down OpenTelemetry SDK:", error);
	} finally {
		process.exit(0);
	}
};

["SIGINT", "SIGTERM"].forEach((signal) => {
	process.on(signal, () => shutdownGracefully(signal));
});

export const tracer = trace.getTracer("expenses-api");
