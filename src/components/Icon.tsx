const paths = {
	home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
	posts: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
	pages: 'M6 3h9l4 4v14H6zM14 3v5h5',
	media: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9.5a1.5 1.5 0 1 0 0-.01',
	tag: 'M3 12V4h8l10 10-8 8zM7.5 8a.5.5 0 1 0 0-.01',
	orders: 'M5 4h14l-1 16H6zM9 8a3 3 0 0 0 6 0',
	products: 'M12 3 3 7.5v9L12 21l9-4.5v-9zM3 7.5 12 12l9-4.5M12 12v9',
	menus: 'M4 6h16M4 12h16M4 18h10',
	widgets: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
	users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6',
	user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM4 21a8 8 0 0 1 16 0',
	settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
	plugins: 'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3',
	back: 'M15 6l-6 6 6 6',
	external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
	menu: 'M4 7h16M4 12h16M4 17h16',
	close: 'M6 6l12 12M18 6 6 18',
	logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h11',
	site: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
	comments: 'M4 5h16v11H9l-5 4z',
	palette: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.7-1.5 1.7-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8.5-9-8.5zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01',
	plus: 'M12 5v14M5 12h14',
	search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3',
	upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
	arrow: 'M5 12h14M13 6l6 6-6 6',
	more: 'M5 12h.01M12 12h.01M19 12h.01',
	columns: 'M4 4h16v16H4zM10 4v16M15 4v16',
	pin: 'M9 4h6l-1 6 4 3H6l4-3zM12 13v8',
	image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9.5a1.5 1.5 0 1 0 0-.01',
	undo: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
	redo: 'M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3',
	check: 'M5 12l5 5L20 7',
	warning:'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
} as const;

export type IconName = keyof typeof paths;

export function Icon( { name, size = 20 }: { name: IconName; size?: number } ) {
	return (
		<svg
			className="wpac-icon"
			width={ size }
			height={ size }
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={ 1.75 }
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d={ paths[ name ] } />
		</svg>
	);
}
