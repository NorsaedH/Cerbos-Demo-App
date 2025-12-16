import type { OidcConfiguration } from "@axa-fr/react-oidc";
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: true,
			retry: false,
			gcTime: 1000 * 5, // 5 seconds
		},
	},
});

export const OIDCconfiguration: OidcConfiguration = {
	client_id: import.meta.env.VITE_CLIENT_ID,
	redirect_uri: `${import.meta.env.VITE_HOST}/#authentication/callback`,
	silent_redirect_uri: `${import.meta.env.VITE_HOST}/#authentication/silent-callback`,
	scope: "openid profile email organization:* offline_access", // offline_access scope allow your client to retrieve the refresh_token
	authority: import.meta.env.VITE_AUTHORITY,
	service_worker_relative_url: "/OidcServiceWorker.js",
	service_worker_only: false,
	preload_user_info: true,
	refresh_time_before_tokens_expiration_in_second: 60,
};
