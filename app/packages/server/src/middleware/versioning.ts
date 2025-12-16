import type { NextFunction, Request, Response } from "express";

// Supported API versions. Extend this array as new versions are introduced.
const SUPPORTED_VERSIONS = ["v1"] as const;
type ApiVersion = (typeof SUPPORTED_VERSIONS)[number];

const normalizeVersion = (value?: string | null): ApiVersion | null => {
	if (!value) return null;
	const v = value.trim().toLowerCase();
	if (v === "1" || v === "v1" || v === "1.0") return "v1";
	return null;
};

export interface VersioningOptions {
	// When mounting a fixed version route like /api/v1, pass the fixed version
	fixedVersion?: ApiVersion;
	// Mark requests hitting legacy mounts (e.g., /api) as deprecated
	deprecateLegacyPath?: boolean;
}

// Version negotiation middleware
// - Reads `Accept-Version` header (e.g., 1, v1)
// - Defaults to v1 if unspecified or unrecognized
// - Sets `X-API-Version` and `Vary: Accept-Version`
// - Optionally adds deprecation headers for legacy /api routes
export const withApiVersion =
	(opts: VersioningOptions = {}) =>
	(req: Request, res: Response, next: NextFunction) => {
		res.setHeader("Vary", "Accept-Version");

		let resolved: ApiVersion | null = null;

		if (opts.fixedVersion) {
			resolved = opts.fixedVersion;
		} else {
			const requested = normalizeVersion(req.header("Accept-Version"));
			resolved = requested ?? "v1";
		}

		// Attach chosen version to request without mutating global Request typings
		const versionedRequest = req as Request & {
			apiVersion?: ApiVersion | null;
		};
		versionedRequest.apiVersion = resolved;
		res.setHeader("X-API-Version", resolved);

		if (opts.deprecateLegacyPath) {
			res.setHeader("Deprecation", "true");
			res.setHeader("Link", '</api/v1>; rel="successor-version"');
			res.setHeader(
				"Warning",
				'299 - "Deprecated API path. Use /api/v1 or set Accept-Version: 1"',
			);
		}

		// If client explicitly requested an unsupported version, emit an informational warning
		const rawHeader = req.header("Accept-Version");
		if (rawHeader && !normalizeVersion(rawHeader)) {
			res.setHeader(
				"X-API-Version-Note",
				"Requested version not available; defaulted to v1",
			);
		}

		next();
	};

export const getSupportedVersions = () => [...SUPPORTED_VERSIONS];
