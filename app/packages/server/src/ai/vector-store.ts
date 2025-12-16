import {
	ChromaClient,
	type Collection,
	OpenAIEmbeddingFunction,
	type Where,
} from "chromadb";
import logger from "../logger";
import { EMBEDDING_MODEL } from "./embedder";
import { AI_ENABLED, OPENAI_API_KEY } from "./openai";

const CHROMA_ENDPOINT = process.env.CHROMA_ENDPOINT || "http://localhost:5666";
const CHROMA_API_TOKEN = process.env.CHROMA_API_TOKEN;

// Define all use case collections
export const USE_CASE_COLLECTIONS = [
	"expenses",
	"loans",
	"claims",
	"patients",
	"transactions",
] as const;

export type UseCase = (typeof USE_CASE_COLLECTIONS)[number];

if (AI_ENABLED && !OPENAI_API_KEY) {
	throw new Error("AI features enabled but OPENAI_API_KEY is missing");
}

const embedder =
	AI_ENABLED && OPENAI_API_KEY
		? new OpenAIEmbeddingFunction({
				openai_api_key: OPENAI_API_KEY,
				openai_model: EMBEDDING_MODEL,
			})
		: null;

const chroma =
	AI_ENABLED && CHROMA_API_TOKEN
		? new ChromaClient({
				path: CHROMA_ENDPOINT,
				auth: {
					provider: "token",
					credentials: CHROMA_API_TOKEN,
				},
			})
		: null;

// Cache for collections
const collections: Map<string, Collection> = new Map();

export async function getCollection(useCase: UseCase = "expenses") {
	if (!AI_ENABLED || !chroma || !embedder) {
		throw new Error("AI features are disabled - OPENAI_API_KEY not configured");
	}

	const collectionName = `${process.env.NODE_ENV || "dev"}_${useCase}`;

	if (!collections.has(collectionName)) {
		const collection = await chroma.getOrCreateCollection({
			name: collectionName,
			embeddingFunction: embedder,
		});
		collections.set(collectionName, collection);
	}

	const existing = collections.get(collectionName);
	if (!existing) {
		throw new Error(`Failed to initialize collection ${collectionName}`);
	}

	return existing;
}

// Initialize all collections at startup
export async function initializeCollections() {
	if (!AI_ENABLED) {
		logger.info("AI features disabled - skipping ChromaDB initialization");
		return;
	}

	if (!CHROMA_API_TOKEN) {
		logger.warn(
			"CHROMA_API_TOKEN not configured - skipping ChromaDB initialization",
		);
		return;
	}

	logger.info("Initializing ChromaDB collections for all use cases...");

	try {
		for (const useCase of USE_CASE_COLLECTIONS) {
			await getCollection(useCase);
			logger.info(`Initialized collection for ${useCase}`);
		}
		logger.info("All ChromaDB collections initialized successfully");
	} catch (error) {
		logger.error(error, "Failed to initialize ChromaDB collections");
		// Don't throw - allow server to start without AI features
	}
}

export async function addDocumentsToChroma(
	documents: {
		id: string;
		content: string;
		metadata: Record<string, unknown>;
	}[],
	useCase: UseCase = "expenses",
) {
	const collection = await getCollection(useCase);
	const ids = documents.map((doc) => doc.id);

	try {
		await collection.add({
			ids,
			documents: documents.map((doc) => doc.content),
			metadatas: documents.map((doc) => {
				// Convert metadata to chromadb-compatible format (string, number, boolean only)
				const compatibleMetadata: Record<string, string | number | boolean> =
					{};
				for (const [key, value] of Object.entries(doc.metadata)) {
					if (
						typeof value === "string" ||
						typeof value === "number" ||
						typeof value === "boolean"
					) {
						compatibleMetadata[key] = value;
					} else {
						// Convert non-primitive values to strings
						compatibleMetadata[key] = String(value);
					}
				}
				return compatibleMetadata;
			}),
		});
	} catch (error) {
		logger.error(
			error,
			`Error adding documents to ${useCase} collection in ChromaDB:`,
		);
	}
	logger.info(`Added ${documents.length} documents to ${useCase} vector DB`);
}

export async function queryChroma(
	query: string,
	nResults: number = 5,
	filter?: Where,
	useCase: UseCase = "expenses",
) {
	const collection = await getCollection(useCase);
	logger.info(
		`Querying ${useCase} vector DB with query: ${query} and filter: ${JSON.stringify(
			filter,
		)}`,
	);
	const queryParams: Parameters<Collection["query"]>[0] = {
		queryTexts: [query],
		nResults,
	};

	if (filter !== undefined) {
		queryParams.where = filter;
	}

	const results = await collection.query(queryParams);
	logger.info(`Query results: ${results.documents.length}`);

	return results;
}

export async function resetChroma() {
	// Reset all collections
	logger.info("Resetting all ChromaDB collections...");
	for (const useCaseName of USE_CASE_COLLECTIONS) {
		try {
			const collection = await getCollection(useCaseName);
			const items = await collection.get({ limit: 1000 });
			logger.info(
				`Deleting ${items.ids.length} items from ${useCaseName} vector DB`,
			);
			if (items.ids.length > 0) {
				await collection.delete({ ids: items.ids });
			}
		} catch (error) {
			logger.error(error, `Error resetting ${useCaseName} collection`);
		}
	}
	logger.info("All ChromaDB collections reset complete");
}
