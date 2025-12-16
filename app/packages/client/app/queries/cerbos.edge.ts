import { AutoUpdatingLoader, Embedded as Cerbos } from "@cerbos/embedded";

const embeddedPdp = `${import.meta.env.VITE_CERBOS_HUB_WASM_BUNDLE_URL}`;

export const cerbos = new Cerbos(
	new AutoUpdatingLoader(embeddedPdp, {
		interval: 1000,
		activateOnLoad: true,
		lenientScopeSearch: true,
		// onDecision(entry) {
		//   console.log("Decision", entry);
		// },
		defaultPolicyVersion: "default",
		// onLoad(metadata) {
		//   console.log("Loaded", metadata);
		// },
	}),
);
