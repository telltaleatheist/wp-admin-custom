import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { sections } from '../sections';
import { href } from '../router';
import { Icon } from './Icon';

interface Props {
	open: boolean;
	onClose: () => void;
}

/** ⌘K: jump to any screen by name. Content search (posts, orders, people) joins later. */
export function JumpTo( { open, onClose }: Props ) {
	const [ query, setQuery ] = useState( '' );
	const [ active, setActive ] = useState( 0 );
	const input = useRef< HTMLInputElement >( null );

	const results = useMemo( () => {
		const q = query.trim().toLowerCase();
		const available = sections.filter( ( s ) => s.show || s.id === 'topics' || s.id === 'profile' );
		if ( ! q ) {
			return available;
		}
		return available.filter( ( s ) => ( s.label + ' ' + ( s.keywords ?? '' ) ).toLowerCase().includes( q ) );
	}, [ query ] );

	useEffect( () => {
		if ( open ) {
			setQuery( '' );
			setActive( 0 );
			// Focus after the dialog paints.
			requestAnimationFrame( () => input.current?.focus() );
		}
	}, [ open ] );

	useEffect( () => setActive( 0 ), [ query ] );

	if ( ! open ) {
		return null;
	}

	const go = ( id: string ) => {
		window.location.hash = href( id );
		onClose();
	};

	const onKeyDown = ( e: React.KeyboardEvent ) => {
		if ( e.key === 'ArrowDown' ) {
			e.preventDefault();
			setActive( ( a ) => Math.min( a + 1, results.length - 1 ) );
		} else if ( e.key === 'ArrowUp' ) {
			e.preventDefault();
			setActive( ( a ) => Math.max( a - 1, 0 ) );
		} else if ( e.key === 'Enter' && results[ active ] ) {
			e.preventDefault();
			go( results[ active ].id );
		} else if ( e.key === 'Escape' ) {
			e.preventDefault();
			onClose();
		}
	};

	return (
		<div className="wpac-jump" role="presentation" onMouseDown={ ( e ) => e.target === e.currentTarget && onClose() }>
			<div className="wpac-jump__box" role="dialog" aria-modal="true" aria-label="Jump to">
				<div className="wpac-jump__field">
					<Icon name="search" />
					<input
						ref={ input }
						autoFocus
						type="search"
						value={ query }
						onChange={ ( e ) => setQuery( e.target.value ) }
						onKeyDown={ onKeyDown }
						placeholder="Jump to a screen or setting…"
						aria-label="Jump to"
						aria-controls="wpac-jump-list"
						aria-activedescendant={ results[ active ] ? 'wpac-jump-' + active : undefined }
					/>
					<kbd>Esc</kbd>
				</div>
				<ul className="wpac-jump__list" id="wpac-jump-list" role="listbox">
					{ results.map( ( s, i ) => (
						<li
							key={ s.id || 'home' }
							id={ 'wpac-jump-' + i }
							role="option"
							aria-selected={ i === active }
							className={ i === active ? 'is-active' : '' }
							onMouseEnter={ () => setActive( i ) }
							onClick={ () => go( s.id ) }
						>
							<Icon name={ s.icon } />
							<span>{ s.label }</span>
							<Icon name="arrow" size={ 16 } />
						</li>
					) ) }
					{ ! results.length && <li className="wpac-jump__none">Nothing matches “{ query }”.</li> }
				</ul>
			</div>
		</div>
	);
}
