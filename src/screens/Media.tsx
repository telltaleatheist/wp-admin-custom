import { useEffect, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { href } from '../router';
import { Icon } from '../components/Icon';
import { Field, TextInput } from '../ui/forms';
import { errorText } from '../content/types';
import { MediaGrid } from '../media/MediaGrid';
import { bytes, mediaFields, thumb, type Media as MediaItem } from '../media/api';

const fmt = new Intl.DateTimeFormat( undefined, { dateStyle: 'medium', timeStyle: 'short' } );

export function Media() {
	const [ current, setCurrent ] = useState< MediaItem | null >( null );
	const [ reload, setReload ] = useState( 0 );
	const [ updated, setUpdated ] = useState< MediaItem | null >( null );

	return (
		<div className={ 'wpac-mediascreen' + ( current ? ' has-details' : '' ) }>
			<div className="wpac-mediascreen__grid">
				<MediaGrid
					selected={ current ? [ current.id ] : [] }
					onPick={ ( m ) => setCurrent( current?.id === m.id ? null : m ) }
					onUploaded={ ( m ) => setCurrent( m ) }
					reload={ reload }
					updated={ updated }
				/>
			</div>
			{ current && (
				<Details
					key={ current.id }
					item={ current }
					onClose={ () => setCurrent( null ) }
					onSaved={ ( m ) => {
						setCurrent( m );
						setUpdated( m );
					} }
					onDeleted={ () => {
						setCurrent( null );
						setReload( ( r ) => r + 1 );
					} }
				/>
			) }
		</div>
	);
}

function Details( { item, onClose, onSaved, onDeleted }: {
	item: MediaItem;
	onClose: () => void;
	onSaved: ( m: MediaItem ) => void;
	onDeleted: () => void;
} ) {
	const [ title, setTitle ] = useState( item.title.raw ?? '' );
	const [ alt, setAlt ] = useState( item.alt_text );
	const [ caption, setCaption ] = useState( item.caption.raw ?? '' );
	const [ description, setDescription ] = useState( item.description.raw ?? '' );
	const [ saving, setSaving ] = useState( false );
	const [ message, setMessage ] = useState< { tone: 'ok' | 'error'; text: string } | null >( null );
	const [ copied, setCopied ] = useState( false );
	const [ asking, setAsking ] = useState( false );
	const [ parent, setParent ] = useState< { id: number; type: string; title: string } | null >( null );

	const isImage = item.mime_type.startsWith( 'image/' );
	const dirty = title !== ( item.title.raw ?? '' ) || alt !== item.alt_text || caption !== ( item.caption.raw ?? '' ) || description !== ( item.description.raw ?? '' );

	useEffect( () => {
		if ( ! item.post ) {
			return;
		}
		apiFetch< { id: number; type: string; title: { rendered: string } } >( { path: `/wp/v2/posts/${ item.post }?_fields=id,type,title` } )
			.catch( () => apiFetch< { id: number; type: string; title: { rendered: string } } >( { path: `/wp/v2/pages/${ item.post }?_fields=id,type,title` } ) )
			.then( ( p ) => setParent( { id: p.id, type: p.type, title: p.title.rendered } ) )
			.catch( () => {} );
	}, [ item.post ] );

	const save = async () => {
		setSaving( true );
		setMessage( null );
		try {
			const m = await apiFetch< MediaItem >( {
				path: `/wp/v2/media/${ item.id }?context=edit&_fields=${ mediaFields }`,
				method: 'POST',
				data: { title, alt_text: alt, caption, description },
			} );
			onSaved( m );
			setMessage( { tone: 'ok', text: 'Saved.' } );
		} catch ( e ) {
			setMessage( { tone: 'error', text: errorText( e ) } );
		} finally {
			setSaving( false );
		}
	};

	const remove = async () => {
		try {
			// Media has no trash in WordPress, so this is final.
			await apiFetch( { path: `/wp/v2/media/${ item.id }?force=true`, method: 'DELETE' } );
			onDeleted();
		} catch ( e ) {
			setMessage( { tone: 'error', text: errorText( e ) } );
		}
	};

	const copy = async () => {
		try {
			await navigator.clipboard.writeText( item.source_url );
			setCopied( true );
			window.setTimeout( () => setCopied( false ), 1600 );
		} catch {
			setMessage( { tone: 'error', text: 'Copying was blocked. The link is: ' + item.source_url } );
		}
	};

	const d = item.media_details;
	const src = thumb( item, 'medium' );

	return (
		<aside className="wpac-mdetails" aria-label="Details">
			<div className="wpac-mdetails__head">
				<h2 className="wpac-card__title">Details</h2>
				<button className="wpac-iconbtn" onClick={ onClose } aria-label="Close details"><Icon name="close" /></button>
			</div>
			<div className="wpac-mdetails__preview">
				{ src ? <img src={ src } alt={ alt } /> : <span className="wpac-mtile__file"><Icon name="pages" size={ 34 } /></span> }
			</div>
			<dl className="wpac-mdetails__facts">
				<dt>File</dt><dd>{ d?.file?.split( '/' ).pop() ?? item.slug }</dd>
				{ d?.width && <><dt>Size</dt><dd>{ d.width } × { d.height } px{ d.filesize ? ' · ' + bytes( d.filesize ) : '' }</dd></> }
				{ ! d?.width && d?.filesize && <><dt>Size</dt><dd>{ bytes( d.filesize ) }</dd></> }
				<dt>Uploaded</dt><dd>{ fmt.format( new Date( item.date ) ) }</dd>
				{ parent && <><dt>Used in</dt><dd><a href={ href( parent.type + 's', parent.id ) }>{ parent.title || '(no title)' }</a></dd></> }
			</dl>
			<div className="wpac-inline">
				<button className="wpac-btn wpac-btn--ghost" onClick={ copy }>{ copied ? 'Copied' : 'Copy link' }</button>
				<a className="wpac-btn wpac-btn--ghost" href={ item.source_url } target="_blank" rel="noreferrer">Open</a>
			</div>
			<div className="wpac-stack">
				<Field label="Title">{ ( id ) => <TextInput id={ id } value={ title } onChange={ setTitle } /> }</Field>
				{ isImage && (
					<Field label="Alt text" help="Describe the image for people who can’t see it. Leave empty if it’s only decoration.">
						{ ( id ) => <textarea id={ id } className="wpac-input wpac-textarea" rows={ 2 } value={ alt } onChange={ ( e ) => setAlt( e.target.value ) } /> }
					</Field>
				) }
				<Field label="Caption">{ ( id ) => <textarea id={ id } className="wpac-input wpac-textarea" rows={ 2 } value={ caption } onChange={ ( e ) => setCaption( e.target.value ) } /> }</Field>
				<Field label="Description">{ ( id ) => <textarea id={ id } className="wpac-input wpac-textarea" rows={ 3 } value={ description } onChange={ ( e ) => setDescription( e.target.value ) } /> }</Field>
			</div>
			<div className="wpac-mdetails__foot">
				<button className="wpac-btn wpac-btn--primary" onClick={ save } disabled={ saving || ! dirty }>{ saving ? 'Saving…' : 'Save' }</button>
				{ message && <span className={ 'wpac-savebar__msg is-' + message.tone }>{ message.text }</span> }
				<span className="wpac-mdetails__del">
					{ asking ? (
						<>
							<button className="wpac-btn wpac-btn--danger-solid" onClick={ remove }>Delete for good</button>
							<button className="wpac-btn wpac-btn--ghost" onClick={ () => setAsking( false ) }>Keep</button>
						</>
					) : (
						<button className="wpac-linkbtn is-danger" onClick={ () => setAsking( true ) }>Delete…</button>
					) }
				</span>
			</div>
			{ asking && <p className="wpac-field__help is-error">This removes the file from the server. Posts that show it will have a broken image.</p> }
		</aside>
	);
}
