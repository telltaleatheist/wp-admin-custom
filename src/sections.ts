import { config } from './config';
import type { IconName } from './components/Icon';

export interface Section {
	id: string;
	label: string;
	icon: IconName;
	/** The matching wp-admin screen, for Back to WP Admin. */
	wpAdmin: string;
	group: 'content' | 'store' | 'site' | 'extend';
	/** Whether it appears in the navigation. */
	show: boolean;
	/** The story that builds it, while it is still a placeholder. */
	story?: string;
}

export const sections: Section[] = [
	{ id: '', label: 'Home', icon: 'home', wpAdmin: 'index.php', group: 'content', show: true, story: 'WPA-16' },
	{ id: 'posts', label: 'Posts', icon: 'posts', wpAdmin: 'edit.php', group: 'content', show: config.can.editPosts, story: 'WPA-4' },
	{ id: 'pages', label: 'Pages', icon: 'pages', wpAdmin: 'edit.php?post_type=page', group: 'content', show: config.can.editPages, story: 'WPA-5' },
	{ id: 'media', label: 'Media', icon: 'media', wpAdmin: 'upload.php', group: 'content', show: config.can.upload, story: 'WPA-6' },
	{ id: 'terms', label: 'Categories & tags', icon: 'tag', wpAdmin: 'edit-tags.php?taxonomy=category', group: 'content', show: config.can.manageTerms, story: 'WPA-7' },
	{ id: 'orders', label: 'Orders', icon: 'orders', wpAdmin: 'admin.php?page=wc-orders', group: 'store', show: config.woocommerce, story: 'WPA-14' },
	{ id: 'products', label: 'Products', icon: 'products', wpAdmin: 'edit.php?post_type=product', group: 'store', show: config.woocommerce, story: 'WPA-15' },
	{ id: 'menus', label: 'Menus', icon: 'menus', wpAdmin: 'nav-menus.php', group: 'site', show: config.can.themeOptions, story: 'WPA-8' },
	{ id: 'widgets', label: 'Widgets', icon: 'widgets', wpAdmin: 'widgets.php', group: 'site', show: config.can.themeOptions, story: 'WPA-9' },
	{ id: 'users', label: 'Users', icon: 'users', wpAdmin: 'users.php', group: 'site', show: config.can.listUsers, story: 'WPA-10' },
	{ id: 'settings', label: 'Settings', icon: 'settings', wpAdmin: 'options-general.php', group: 'site', show: config.can.options, story: 'WPA-11' },
	{ id: 'plugins', label: 'Plugins', icon: 'plugins', wpAdmin: 'plugins.php', group: 'extend', show: config.can.plugins, story: 'WPA-12' },
	{ id: 'profile', label: 'Your profile', icon: 'user', wpAdmin: 'profile.php', group: 'extend', show: false, story: 'WPA-10' },
];

export const groupLabels: Record< Section[ 'group' ], string > = {
	content: 'Content',
	store: 'Store',
	site: 'Site',
	extend: 'Extend',
};

export function findSection( id: string | undefined ): Section | undefined {
	return sections.find( ( s ) => s.id === ( id ?? '' ) );
}
