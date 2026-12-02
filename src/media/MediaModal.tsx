import { createPortal, useEffect, useState } from '@wordpress/element';
import { Icon } from '../components/Icon';
import { MediaGrid, type MediaFilter } from './MediaGrid';
import type { Media } from './api';

/** The media library as a dialog: pick one item (or several). */
export function MediaModal( { title = 'Choose media', only, multiple, initial = [], onClose, onChoose }: {
	title?: string;
	only?: MediaFilter[];
	multiple?: boolean;
	initial?: number[];
	onClose: () => void;
	onChoose: ( items: Media[] ) => void;
} ) {
	const [ chosen, setChosen ] = useState< Media[] >( [] );
	const [ ids, setIds ] = useState< number[] >( initial );

	useEffect( () => {
		const onKey = ( e: KeyboardEvent ) => e.key === 'Escape' && onClose();
		window.addEventListener( 'keydown', onKey );
		return () => window.removeEventListener( 'keydown', onKey );
	}, [ onClose ] );

	const pick = ( m: Media, additive: boolean ) => {
		if ( multiple && additive ) {
			const has = ids.includes( m.id );
			setIds( has ? ids.filter( ( x ) => x !== m.id ) : [ ...ids, m.id ] );
			setChosen( has ? chosen.filter( ( x ) => x.id !== m.id ) : [ ...chosen, m ] );
		} else {
			setIds( [ m.id ] );
			setChosen( [ m ] );
		}
	};

	return createPortal(
		<div className="wpac-modal" role="dialog" aria-modal="true" aria-label={ title }>
			<div className="wpac-modal__scrim" onClick={ onClose } />
			<div className="wpac-modal__box">
				<header className="wpac-modal__head">
					<h2 className="wpac-card__title">{ title }</h2>
					<button className="wpac-iconbtn" onClick={ onClose } aria-label="Close"><Icon name="close" /></button>
				</header>
				<div className="wpac-modal__body">
					<MediaGrid selected={ ids } onPick={ pick } only={ only } onUploaded={ ( m ) => pick( m, !! multiple ) } />
				</div>
				<footer className="wpac-modal__foot">
					<span className="wpac-dim">{ multiple ? 'Shift-click to choose several.' : '' }</span>
					<button className="wpac-btn wpac-btn--ghost" onClick={ onClose }>Cancel</button>
					<button className="wpac-btn wpac-btn--primary" disabled={ ! chosen.length } onClick={ () => onChoose( chosen ) }>
						{ chosen.length > 1 ? `Use ${ chosen.length } items` : 'Use this' }
					</button>
				</footer>
			</div>
		</div>,
		document.body
	);
}
