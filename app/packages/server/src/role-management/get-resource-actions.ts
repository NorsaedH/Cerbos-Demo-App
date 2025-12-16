import { cerbos } from "../cerbos";

export async function getResourceActions() {
	const { policies } = await cerbos.inspectPolicies({});

	const resourceActions: Record<string, string[]> = {};

	// Extract resource actions from policies
	const policyIds = Object.keys(policies).filter((policyId) =>
		policyId.includes("resource."),
	);
	for (const policyId of policyIds) {
		const policy = policies[policyId];
		if (!policy) continue;

		const { actions } = policy;

		const [, kind] = policyId.split(".");

		if (kind) {
			resourceActions[kind] = actions.filter((action) => action !== "*");
		}
	}

	return resourceActions;
}
