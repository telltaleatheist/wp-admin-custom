export interface WpacConfig {
	siteName: string;
	adminUrl: string;
	restRoot: string;
	nonce: string;
	user: string;
}

declare global {
	interface Window {
		wpacConfig: WpacConfig;
	}
}

export const config: WpacConfig = window.wpacConfig;
