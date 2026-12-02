export interface WpacConfig {
	siteName: string;
	siteUrl: string;
	adminUrl: string;
	backUrl: string;
	logoutUrl: string;
	restRoot: string;
	nonce: string;
	user: { id: number; name: string; avatar: string };
	can: {
		editPosts: boolean;
		publishPosts: boolean;
		editPages: boolean;
		publishPages: boolean;
		upload: boolean;
		manageTerms: boolean;
		moderate: boolean;
		themeOptions: boolean;
		listUsers: boolean;
		options: boolean;
		plugins: boolean;
	};
	woocommerce: boolean;
	/** "Visible to search engines" is off. */
	searchHidden: boolean;
	/** The admin theme id; WPA-18 makes it per user and per site. */
	theme?: string;
}

declare global {
	interface Window {
		wpacConfig: WpacConfig;
	}
}

export const config: WpacConfig = window.wpacConfig;

/** A wp-admin URL that does not bounce back to the new admin. */
export function wpAdminUrl( path = 'index.php' ): string {
	const url = new URL( path, config.adminUrl );
	url.searchParams.set( 'wpac-back', '1' );
	return url.toString();
}
