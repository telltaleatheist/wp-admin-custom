/**
 * Admin themes. Every color, font and radius in the app comes from the active
 * theme's tokens, applied as --wpac-* CSS variables on the document root.
 * WPA-18 loads installed themes (theme.json) on top of these built-in ones.
 */

export interface ThemeTokens {
	bg: string;
	nav: string;
	panel: string;
	panel2: string;
	line: string;
	text: string;
	strong: string;
	muted: string;
	accent: string;
	accent2: string;
	onAccent: string;
	link: string;
	danger: string;
	ok: string;
	grid: string;
	fontDisplay: string;
	fontBody: string;
	fontMono: string;
	radius: string;
}

export interface AdminTheme {
	id: string;
	name: string;
	description: string;
	scheme: 'dark' | 'light';
	tokens: ThemeTokens;
}

const fonts = {
	fontDisplay: '"Saira Condensed", "Arial Narrow", sans-serif',
	fontBody: '"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif',
	fontMono: '"IBM Plex Mono", ui-monospace, Menlo, monospace',
	radius: '12px',
};

export const builtInThemes: AdminTheme[] = [
	{
		id: 'reverse-engineered',
		name: 'Reverse Engineered',
		description: 'Amber on deep black. The default.',
		scheme: 'dark',
		tokens: {
			bg: '#0b0c0f',
			nav: '#07080a',
			panel: '#15171c',
			panel2: '#1b1e24',
			line: '#2b2f38',
			text: '#dde1e8',
			strong: '#ffffff',
			muted: '#8d95a3',
			accent: '#e8a531',
			accent2: '#f5c25e',
			onAccent: '#15110a',
			link: '#8cc1ff',
			danger: '#ff8a80',
			ok: '#4cc38a',
			grid: 'rgba(255, 255, 255, 0.022)',
			...fonts,
		},
	},
	{
		id: 'daylight',
		name: 'Daylight',
		description: 'Light, for bright rooms.',
		scheme: 'light',
		tokens: {
			bg: '#f4f5f7',
			nav: '#ffffff',
			panel: '#ffffff',
			panel2: '#eef0f3',
			line: '#dfe3e9',
			text: '#1b1f27',
			strong: '#0b0d12',
			muted: '#59616e',
			accent: '#e8a531',
			accent2: '#8f4a00',
			onAccent: '#15110a',
			link: '#1f5fbf',
			danger: '#b3261e',
			ok: '#1e7f4c',
			grid: 'rgba(0, 0, 0, 0.035)',
			...fonts,
		},
	},
	{
		id: 'midnight',
		name: 'Midnight',
		description: 'Cool blue-black.',
		scheme: 'dark',
		tokens: {
			bg: '#0c0f17',
			nav: '#080a10',
			panel: '#131826',
			panel2: '#1a2032',
			line: '#283047',
			text: '#dfe4f0',
			strong: '#ffffff',
			muted: '#8e97ad',
			accent: '#8ea2ff',
			accent2: '#b3c0ff',
			onAccent: '#0c0f17',
			link: '#8cc1ff',
			danger: '#ff8a80',
			ok: '#4cc38a',
			grid: 'rgba(255, 255, 255, 0.022)',
			...fonts,
		},
	},
	{
		id: 'field',
		name: 'Field',
		description: 'Olive and green, low glare.',
		scheme: 'dark',
		tokens: {
			bg: '#0c0f0c',
			nav: '#070907',
			panel: '#141a15',
			panel2: '#1a221b',
			line: '#28332a',
			text: '#dce6dd',
			strong: '#ffffff',
			muted: '#8c9a8e',
			accent: '#7fd08f',
			accent2: '#a6e3b1',
			onAccent: '#071108',
			link: '#8cc1ff',
			danger: '#ff8a80',
			ok: '#7fd08f',
			grid: 'rgba(255, 255, 255, 0.022)',
			...fonts,
		},
	},
];

function kebab( key: string ): string {
	return key.replace( /[A-Z]/g, ( c ) => '-' + c.toLowerCase() );
}

/** Writes a theme's tokens onto the document as --wpac-* variables. */
export function applyTheme( theme: AdminTheme ): void {
	const root = document.documentElement;
	for ( const [ key, value ] of Object.entries( theme.tokens ) ) {
		root.style.setProperty( '--wpac-' + kebab( key ), value );
	}
	root.style.colorScheme = theme.scheme;
	root.dataset.wpacTheme = theme.id;
}

export function findTheme( id: string | undefined ): AdminTheme {
	return builtInThemes.find( ( t ) => t.id === id ) ?? builtInThemes[ 0 ];
}
