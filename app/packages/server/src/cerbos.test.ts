const grpcConstructorSpy = jest.fn();

jest.mock("@cerbos/grpc", () => ({
	GRPC: class {
		constructor(...args: unknown[]) {
			grpcConstructorSpy(...args);
		}
	},
}));

const loadCerbosModule = () => import("./cerbos");

describe("AuthorizationError", () => {
	test("extends Error with the expected name and message", async () => {
		const { AuthorizationError } = await loadCerbosModule();
		const message = "Access denied";
		const error = new AuthorizationError(message);

		expect(error).toBeInstanceOf(Error);
		expect(error.name).toBe("AuthorizationError");
		expect(error.message).toBe(message);
	});
});

describe("RESOURCE_KINDS", () => {
	test("exposes only unique resource identifiers", async () => {
		const { RESOURCE_KINDS } = await loadCerbosModule();
		const values = Object.values(RESOURCE_KINDS);
		const uniqueValues = new Set(values);

		expect(uniqueValues.size).toBe(values.length);
	});

	test("includes the expected expense resource kind", async () => {
		const { RESOURCE_KINDS } = await loadCerbosModule();

		expect(RESOURCE_KINDS.expense).toBe("app::expense");
	});
});

describe("cerbos gRPC client", () => {
	test("instantiates the Cerbos client with default credentials", () => {
		jest.isolateModules(() => {
			// Using require ensures the module executes within the isolated registry.
			// eslint-disable-next-line @typescript-eslint/no-var-requires
			require("./cerbos");
		});

		expect(grpcConstructorSpy).toHaveBeenCalledWith("localhost:3593", {
			tls: false,
			adminCredentials: {
				username: "cerbos",
				password: "cerbosAdmin",
			},
		});
	});
});
