import { credentialsFromEnv, StoresClient } from "@cerbos/hub";

if (!process.env.CERBOS_HUB_STORE_ID) {
	throw new Error("CERBOS_HUB_STORE_ID environment variable is not set.");
}

if (
	!process.env.CERBOS_HUB_CLIENT_ID ||
	!process.env.CERBOS_HUB_CLIENT_SECRET
) {
	throw new Error(
		"CERBOS_HUB_CLIENT_ID and CERBOS_HUB_CLIENT_SECRET environment variables are not set.",
	);
}

class CerbosStoreManager {
	private client: StoresClient;

	private readonly storeId: string;

	constructor(storeId: string) {
		this.client = new StoresClient({ credentials: credentialsFromEnv() });
		this.storeId = storeId;
	}

	async addRolePolicy(policy: string, path: string): Promise<void> {
		if (path.includes("FIXTURE_")) return;
		await this.client.modifyFiles({
			storeId: this.storeId,
			operations: [
				{
					addOrUpdate: {
						path: path,
						contents: Buffer.from(policy, "utf-8"),
					},
				},
			],
		});
	}

	async removeRolePolicies(paths: string[]): Promise<void> {
		await this.client.modifyFiles({
			storeId: this.storeId,
			operations: paths
				.filter((path) => !path.includes("FIXTURE_"))
				.map((path) => ({
					delete: path,
				})),
		});
	}
}

const cerbosStoreManager = new CerbosStoreManager(
	process.env.CERBOS_HUB_STORE_ID,
);

export { cerbosStoreManager };
