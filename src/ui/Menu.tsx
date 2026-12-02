import { useEffect, useRef, useState } from '@wordpress/element';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../components/Icon';

/** A small popover menu that closes on outside click, Esc, or choosing an item. */
export function Menu( { label, icon, iconOnly, align = 'start', children }: {
	label: string;
	icon?: IconName;
	iconOnly?: boolean;
	align?: 'start' | 'end';
	children: ReactNode;
} ) {
	const [ open, setOpen ] = useState( false );
	const box = useRef< HTMLDivElement >( null );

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

	return (
		<div className="wpac-menu" ref={ box }>
			<button
				className={ iconOnly ? 'wpac-iconbtn' : 'wpac-btn wpac-btn--ghost' }
				aria-expanded={ open }
				aria-haspopup="menu"
				aria-label={ iconOnly ? label : undefined }
				onClick={ () => setOpen( ! open ) }
			>
				{ icon && <Icon name={ icon } size={ 18 } /> }
				{ ! iconOnly && label }
			</button>
			{ open && (
				<div
					className={ 'wpac-menu__pop wpac-menu__pop--' + align }
					role="menu"
					onClick={ ( e ) => {
						// Choosing an action closes the menu; ticking a checkbox doesn't.
						if ( ( e.target as HTMLElement ).closest( 'a, button' ) ) {
							setOpen( false );
						}
					} }
				>
					{ children }
				</div>
			) }
		</div>
	);
}
