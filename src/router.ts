import { useEffect, useState } from '@wordpress/element';

/** The current route from the URL hash, e.g. "#/posts/12" gives ["posts", "12"]. */
function read(): string[] {
	return window.location.hash.replace( /^#\/?/, '' ).split( '/' ).filter( Boolean );
}

export function useRoute(): string[] {
	const [ route, setRoute ] = useState( read );
	useEffect( () => {
		const onChange = () => setRoute( read() );
		window.addEventListener( 'hashchange', onChange );
		return () => window.removeEventListener( 'hashchange', onChange );
	}, [] );
	return route;
}

export function href( ...parts: Array< string | number > ): string {
	return '#/' + parts.join( '/' );
}
