import { config } from './config';
import type { IconName } from './components/Icon';

export type Group = 'top' | 'content' | 'store' | 'site' | 'apps' | 'foot';

export interface Section {
	id: string;
	label: string;
	icon: IconName;
	/** The matching wp-admin screen, for Back to WP Admin. */
	wpAdmin: string;
	group: Group;
	/** Whether it appears in the navigation. */
	show: boolean;
	/** Extra words the ⌘K jump-to matches on. */
	keywords?: string;
}

const store = config.woocommerce;

export const sections: Section[] = [
	{ id: '', label: 'Home', icon: 'home', wpAdmin: 'index.php', group: 'top', show: true, keywords: 'dashboard start' },

	{ id: 'posts', label: 'Posts', icon: 'posts', wpAdmin: 'edit.php', group: 'content', show: config.can.editPosts, keywords: 'blog articles write' },
	{ id: 'pages', label: 'Pages', icon: 'pages', wpAdmin: 'edit.php?post_type=page', group: 'content', show: config.can.editPages },
	{ id: 'media', label: 'Media', icon: 'media', wpAdmin: 'upload.php', group: 'content', show: config.can.upload, keywords: 'images files uploads library' },
	{ id: 'comments', label: 'Comments', icon: 'comments', wpAdmin: 'edit-comments.php', group: 'content', show: config.can.moderate, keywords: 'discussion spam' },
	{ id: 'topics', label: 'Topics', icon: 'tag', wpAdmin: 'edit-tags.php?taxonomy=category', group: 'content', show: false, keywords: 'categories tags taxonomy' },

	{ id: 'orders', label: 'Orders', icon: 'orders', wpAdmin: 'admin.php?page=wc-orders', group: 'store', show: store, keywords: 'woocommerce sales' },
	{ id: 'products', label: 'Products', icon: 'products', wpAdmin: 'edit.php?post_type=product', group: 'store', show: store, keywords: 'woocommerce shop' },
	{ id: 'customers', label: 'Customers', icon: 'users', wpAdmin: 'admin.php?page=wc-admin&path=/customers', group: 'store', show: store, keywords: 'woocommerce buyers' },

	{ id: 'look', label: 'Look & feel', icon: 'palette', wpAdmin: 'themes.php', group: 'site', show: config.can.themeOptions, keywords: 'appearance themes customize widgets colors admin theme' },
	{ id: 'menus', label: 'Site menus', icon: 'menus', wpAdmin: 'nav-menus.php', group: 'site', show: config.can.themeOptions, keywords: 'navigation' },
	{ id: 'people', label: 'People', icon: 'user', wpAdmin: 'users.php', group: 'site', show: config.can.listUsers, keywords: 'users roles accounts' },

	{ id: 'apps', label: 'Add or manage apps', icon: 'plugins', wpAdmin: 'plugins.php', group: 'apps', show: config.can.plugins, keywords: 'plugins install' },

	{ id: 'settings', label: 'Settings', icon: 'settings', wpAdmin: 'options-general.php', group: 'foot', show: config.can.options, keywords: 'options general reading writing permalinks privacy' },
	{ id: 'profile', label: 'Your profile', icon: 'user', wpAdmin: 'profile.php', group: 'foot', show: false, keywords: 'account password' },
];

export const groupLabels: Partial< Record< Group, string > > = {
	content: 'Content',
	store: 'Store',
	site: 'Site',
	apps: 'Apps',
};

export const navGroups: Group[] = [ 'top', 'content', 'store', 'site', 'apps' ];

export function findSection( id: string | undefined ): Section | undefined {
	return sections.find( ( s ) => s.id === ( id ?? '' ) );
}

/** Things the Create button makes. */
export interface CreateItem {
	label: string;
	icon: IconName;
	/** A route in the app, or a wp-admin path while the screen isn't built. */
	route?: string;
	wpAdmin?: string;
	show: boolean;
}

export const createItems: CreateItem[] = [
	{ label: 'Post', icon: 'posts', wpAdmin: 'post-new.php', show: config.can.editPosts },
	{ label: 'Page', icon: 'pages', wpAdmin: 'post-new.php?post_type=page', show: config.can.editPages },
	{ label: 'Upload', icon: 'upload', wpAdmin: 'media-new.php', show: config.can.upload },
	{ label: 'Product', icon: 'products', wpAdmin: 'post-new.php?post_type=product', show: store },
];
