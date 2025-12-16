import { OpenAIEmbeddings } from "@langchain/openai";
import { AI_ENABLED, OPENAI_API_KEY } from "./openai";

export const EMBEDDING_MODEL = "text-embedding-3-large";

if (AI_ENABLED && !OPENAI_API_KEY) {
	throw new Error("AI features enabled but OPENAI_API_KEY is missing");
}

export const embeddings =
	AI_ENABLED && OPENAI_API_KEY
		? new OpenAIEmbeddings({
				apiKey: OPENAI_API_KEY,
				batchSize: 512, // Default value if omitted is 512. Max is 2048
				model: EMBEDDING_MODEL,
			})
		: null;
