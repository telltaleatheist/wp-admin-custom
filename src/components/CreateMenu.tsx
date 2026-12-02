import { useEffect, useRef, useState } from '@wordpress/element';
import { createItems } from '../sections';
import { wpAdminUrl } from '../config';
import { href } from '../router';
import { Icon } from './Icon';

/** The one Create button: post, page, upload, product. */
export function CreateMenu() {
	const [ open, setOpen ] = useState( false );
	const box = useRef< HTMLDivElement >( null );
	const items = createItems.filter( ( i ) => i.show );

	useEffect( () => {
		if ( ! open ) {
			return;
		}
		const onDown = ( e: MouseEvent ) => {
			if ( box.current && ! box.current.contains( e.target as Node ) ) {
				setOpen( false );
			}
		};
		const onKey = ( e: KeyboardEvent ) => e.key === 'Escape' && setOpen( false );
		document.addEventListener( 'mousedown', onDown );
		document.addEventListener( 'keydown', onKey );
		return () => {
			document.removeEventListener( 'mousedown', onDown );
			document.removeEventListener( 'keydown', onKey );
		};
	}, [ open ] );

	if ( ! items.length ) {
		return null;
	}

	return (
		<div className="wpac-create" ref={ box }>
			<button
				className="wpac-btn wpac-btn--primary wpac-create__btn"
				aria-expanded={ open }
				aria-haspopup="menu"
				onClick={ () => setOpen( ! open ) }
			>
				<Icon name="plus" size={ 18 } />
				Create
			</button>
			{ open && (
				<div className="wpac-create__menu" role="menu">
					{ items.map( ( item ) => (
						<a
							key={ item.label }
							role="menuitem"
							className="wpac-create__item"
							href={ item.route ? href( item.route ) : wpAdminUrl( item.wpAdmin ) }
							onClick={ () => setOpen( false ) }
						>
							<Icon name={ item.icon } />
							{ item.label }
						</a>
					) ) }
				</div>
			) }
		</div>
	);
}
