import type { ComponentType } from 'react';
import { Shell } from './components/Shell';
import { findSection } from './sections';
import { useRoute } from './router';
import { Placeholder } from './screens/Placeholder';
import { NotFound } from './screens/NotFound';
import { Settings } from './screens/Settings';
import { Posts } from './screens/Posts';

/** Screens that are built. Every other section shows its placeholder. */
const screens: Record< string, ComponentType > = {
	settings: Settings,
	posts: Posts,
};

export function App() {
	const route = useRoute();
	const section = findSection( route[ 0 ] );
	const Screen = section ? screens[ section.id ] : undefined;

	return (
		<Shell current={ section }>
			{ ! section && <NotFound /> }
			{ section && Screen && <Screen key={ section.id } /> }
			{ section && ! Screen && <Placeholder section={ section } /> }
		</Shell>
	);
}
