import { useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { config } from '../config';
import { setSiteState, useSiteState } from '../site-state';
import { Icon } from './Icon';

/**
 * The few warnings that earn a strip on every screen (fixes doc #1 and #4).
 * Everything else goes to the notification inbox.
 */
export function SiteWarnings() {
	const { searchHidden } = useSiteState();
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );

	if ( ! searchHidden ) {
		return null;
	}

	const send = async ( data: Record< string, boolean > ) => {
		setBusy( true );
		setError( '' );
		try {
			await apiFetch( { path: '/wpac/v1/settings', method: 'POST', data } );
			setSiteState( { searchHidden: false } );
		} catch ( e ) {
			setError( ( e as { message?: string } ).message ?? 'That didn’t work.' );
		} finally {
			setBusy( false );
		}
	};

	return (
		<div className="wpac-strip" role="status">
			<Icon name="warning" />
			<span className="wpac-strip__text">
				Search engines can’t see this site.{ error && ' ' + error }
			</span>
			{ config.can.options && (
				<>
					<button className="wpac-strip__quiet" onClick={ () => send( { hiddenOnPurpose: true } ) } disabled={ busy }>
						It’s private on purpose
					</button>
					<button className="wpac-strip__btn" onClick={ () => send( { searchVisible: true } ) } disabled={ busy }>
						{ busy ? 'Working…' : 'Make visible' }
					</button>
				</>
			) }
		</div>
	);
}
