import { createGcpLoggingPinoConfig } from "@google-cloud/pino-logging-gcp-config";
import pino, { type LoggerOptions, type TransportSingleOptions } from "pino";

const nodeEnv = process.env.NODE_ENV ?? "development";
// const level =
// 	process.env.LOG_LEVEL ?? (nodeEnv === "production" ? "info" : "debug");

let options: LoggerOptions = {
	level: "debug",
};

if (nodeEnv !== "production") {
	options.transport = {
		target: "pino-pretty",
		options: {
			colorize: true,
			translateTime: "SYS:standard",
			ignore: "pid,hostname",
		},
	} satisfies TransportSingleOptions;
} else {
	options = createGcpLoggingPinoConfig(
		{
			serviceContext: {
				service: "policy-nexus",
			},
		},
		{
			level: "debug",
		},
	);
}

const logger = pino(options);
export default logger;
export type Logger = typeof logger;
