import { useEffect, useState } from '@wordpress/element';
import { config } from './config';

/**
 * Site-wide facts more than one screen shows (the search-engine warning strip,
 * Settings). Screens that change them call setSiteState so every listener updates.
 */
interface SiteState {
	searchHidden: boolean;
}

let state: SiteState = { searchHidden: config.searchHidden };
const listeners = new Set< ( s: SiteState ) => void >();

export function setSiteState( patch: Partial< SiteState > ): void {
	state = { ...state, ...patch };
	listeners.forEach( ( l ) => l( state ) );
}

export function useSiteState(): SiteState {
	const [ s, set ] = useState( state );
	useEffect( () => {
		listeners.add( set );
		return () => {
			listeners.delete( set );
		};
	}, [] );
	return s;
}
