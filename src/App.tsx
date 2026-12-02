import { Shell } from './components/Shell';
import { findSection } from './sections';
import { useRoute } from './router';
import { Placeholder } from './screens/Placeholder';
import { NotFound } from './screens/NotFound';

export function App() {
	const route = useRoute();
	const section = findSection( route[ 0 ] );

	return (
		<Shell current={ section }>
			{ section ? <Placeholder section={ section } /> : <NotFound /> }
		</Shell>
	);
}
