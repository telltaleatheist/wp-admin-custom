import { useEffect, useRef, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { config } from '../config';
import { Icon } from '../components/Icon';
import { Notice } from '../ui/forms';
import { errorText, fetchList } from '../content/types';
import { extension, mediaFields, thumb, uploadFile, type Media } from './api';

export type MediaFilter = 'all' | 'image' | 'video' | 'audio' | 'application';

const types: Array< { id: MediaFilter; label: string } > = [
	{ id: 'all', label: 'Everything' },
	{ id: 'image', label: 'Images' },
	{ id: 'video', label: 'Video' },
	{ id: 'audio', label: 'Audio' },
	{ id: 'application', label: 'Documents' },
];

const monthName = new Intl.DateTimeFormat( undefined, { month: 'long', year: 'numeric' } );

interface Upload {
	key: string;
	name: string;
	progress: number;
	error?: string;
}

interface Props {
	/** Ids that show as chosen. */
	selected: number[];
	onPick: ( m: Media, additive: boolean ) => void;
	/** Limit to some types, e.g. ['image'] in an image picker. */
	only?: MediaFilter[];
	/** Called with each new upload, so the parent can select it. */
	onUploaded?: ( m: Media ) => void;
	/** Bump to reload, e.g. after a delete. */
	reload?: number;
	/** A changed item to show without reloading. */
	updated?: Media | null;
}

/** Search, filters, drag-and-drop uploads with progress, and the grid. */
export function MediaGrid( { selected, onPick, only, onUploaded, reload = 0, updated }: Props ) {
	const [ items, setItems ] = useState< Media[] | null >( null );
	const [ type, setType ] = useState< MediaFilter >( only?.length === 1 ? only[ 0 ] : 'all' );
	const [ month, setMonth ] = useState( '' );
	const [ months, setMonths ] = useState< string[] >( [] );
	const [ search, setSearch ] = useState( '' );
	const [ query, setQuery ] = useState( '' );
	const [ page, setPage ] = useState( 1 );
	const [ pages, setPages ] = useState( 0 );
	const [ uploads, setUploads ] = useState< Upload[] >( [] );
	const [ dragging, setDragging ] = useState( false );
	const [ error, setError ] = useState( '' );
	const input = useRef< HTMLInputElement >( null );
	const dragDepth = useRef( 0 );

	useEffect( () => {
		apiFetch< string[] >( { path: '/wpac/v1/media-months' } ).then( setMonths ).catch( () => {} );
	}, [] );

	useEffect( () => {
		const t = window.setTimeout( () => {
			setQuery( search.trim() );
			setPage( 1 );
		}, 250 );
		return () => window.clearTimeout( t );
	}, [ search ] );

	useEffect( () => {
		let live = true;
		const params = new URLSearchParams( { context: 'edit', per_page: '40', page: String( page ), _fields: mediaFields } );
		if ( type !== 'all' ) {
			params.set( type === 'application' ? 'mime_type' : 'media_type', type === 'application' ? 'application' : type );
		}
		if ( query ) {
			params.set( 'search', query );
		}
		if ( month ) {
			const [ y, m ] = month.split( '-' ).map( Number );
			params.set( 'after', new Date( y, m - 1, 1 ).toISOString() );
			params.set( 'before', new Date( y, m, 1 ).toISOString() );
		}
		fetchList< Media >( '/wp/v2/media?' + params )
			.then( ( r ) => {
				if ( ! live ) {
					return;
				}
				setItems( ( prev ) => ( page > 1 && prev ? [ ...prev, ...r.items ] : r.items ) );
				setPages( r.pages );
			} )
			.catch( ( e ) => live && setError( errorText( e ) ) );
		return () => {
			live = false;
		};
	}, [ type, query, month, page, reload ] );

	useEffect( () => {
		if ( updated ) {
			setItems( ( list ) => list?.map( ( m ) => ( m.id === updated.id ? updated : m ) ) ?? list );
		}
	}, [ updated ] );

	const upload = ( files: FileList | File[] ) => {
		Array.from( files ).forEach( ( file ) => {
			const key = file.name + Math.random();
			setUploads( ( u ) => [ ...u, { key, name: file.name, progress: 0 } ] );
			uploadFile( file, ( p ) => setUploads( ( u ) => u.map( ( x ) => ( x.key === key ? { ...x, progress: p } : x ) ) ) )
				.then( ( m ) => {
					setUploads( ( u ) => u.filter( ( x ) => x.key !== key ) );
					setItems( ( list ) => [ m, ...( list ?? [] ) ] );
					onUploaded?.( m );
				} )
				.catch( ( e ) => setUploads( ( u ) => u.map( ( x ) => ( x.key === key ? { ...x, error: errorText( e ) } : x ) ) ) );
		} );
	};

	const shownTypes = only ? types.filter( ( t ) => only.includes( t.id ) ) : types;

	return (
		<div
			className={ 'wpac-media' + ( dragging ? ' is-dragging' : '' ) }
			onDragEnter={ ( e ) => {
				if ( e.dataTransfer.types.includes( 'Files' ) ) {
					dragDepth.current++;
					setDragging( true );
				}
			} }
			onDragLeave={ () => {
				dragDepth.current = Math.max( 0, dragDepth.current - 1 );
				if ( ! dragDepth.current ) {
					setDragging( false );
				}
			} }
			onDragOver={ ( e ) => e.preventDefault() }
			onDrop={ ( e ) => {
				e.preventDefault();
				dragDepth.current = 0;
				setDragging( false );
				if ( e.dataTransfer.files.length ) {
					upload( e.dataTransfer.files );
				}
			} }
		>
			<div className="wpac-filters">
				<label className="wpac-searchbox">
					<Icon name="search" size={ 18 } />
					<input type="search" value={ search } onChange={ ( e ) => setSearch( e.target.value ) } placeholder="Search media" aria-label="Search media" />
				</label>
				{ shownTypes.length > 1 && (
					<select className="wpac-input wpac-select wpac-filters__select" value={ type } onChange={ ( e ) => {
						setType( e.target.value as MediaFilter );
						setPage( 1 );
					} } aria-label="Type">
						{ shownTypes.map( ( t ) => <option key={ t.id } value={ t.id }>{ t.label }</option> ) }
					</select>
				) }
				{ months.length > 1 && (
					<select className="wpac-input wpac-select wpac-filters__select" value={ month } onChange={ ( e ) => {
						setMonth( e.target.value );
						setPage( 1 );
					} } aria-label="Month">
						<option value="">Any time</option>
						{ months.map( ( m ) => {
							const [ y, mo ] = m.split( '-' ).map( Number );
							return <option key={ m } value={ m }>{ monthName.format( new Date( y, mo - 1, 1 ) ) }</option>;
						} ) }
					</select>
				) }
				{ config.can.upload && (
					<>
						<button className="wpac-btn wpac-btn--primary" onClick={ () => input.current?.click() }>
							<Icon name="upload" size={ 18 } />
							Upload
						</button>
						<input ref={ input } type="file" multiple hidden accept={ only?.includes( 'image' ) && only.length === 1 ? 'image/*' : undefined } onChange={ ( e ) => {
							if ( e.target.files?.length ) {
								upload( e.target.files );
							}
							e.target.value = '';
						} } />
					</>
				) }
			</div>

			{ uploads.length > 0 && (
				<ul className="wpac-uploads">
					{ uploads.map( ( u ) => (
						<li key={ u.key } className={ u.error ? 'is-error' : '' }>
							<span className="wpac-uploads__name">{ u.name }</span>
							{ u.error ? (
								<>
									<span className="wpac-uploads__err">{ u.error }</span>
									<button className="wpac-linkbtn" onClick={ () => setUploads( ( x ) => x.filter( ( y ) => y.key !== u.key ) ) }>Dismiss</button>
								</>
							) : (
								<span className="wpac-uploads__bar"><span style={ { width: Math.round( u.progress * 100 ) + '%' } } /></span>
							) }
						</li>
					) ) }
				</ul>
			) }

			{ error && <Notice tone="error">{ error }</Notice> }
			{ items === null && ! error && <p className="wpac-loading">Loading media…</p> }
			{ items && items.length === 0 && (
				<div className="wpac-dropzone">
					<Icon name="upload" size={ 28 } />
					<strong>{ query || month || type !== 'all' ? 'Nothing matches.' : 'No media yet.' }</strong>
					<span>Drop files anywhere here to upload them.</span>
				</div>
			) }
			{ items && items.length > 0 && (
				<ul className="wpac-mgrid">
					{ items.map( ( m ) => {
						const src = thumb( m );
						const on = selected.includes( m.id );
						return (
							<li key={ m.id }>
								<button
									className={ 'wpac-mtile' + ( on ? ' is-on' : '' ) }
									onClick={ ( e ) => onPick( m, e.shiftKey || e.metaKey || e.ctrlKey ) }
									aria-pressed={ on }
									aria-label={ m.title.rendered || m.slug }
								>
									{ src ? <img src={ src } alt="" loading="lazy" /> : (
										<span className="wpac-mtile__file"><Icon name="pages" size={ 26 } /><b>{ extension( m ) }</b></span>
									) }
									{ ! src && <span className="wpac-mtile__name">{ m.title.raw || m.title.rendered }</span> }
									{ on && <span className="wpac-mtile__check"><Icon name="check" size={ 14 } /></span> }
								</button>
							</li>
						);
					} ) }
				</ul>
			) }
			{ page < pages && (
				<button className="wpac-btn wpac-btn--ghost wpac-more" onClick={ () => setPage( page + 1 ) }>Show more</button>
			) }
			{ dragging && <div className="wpac-media__drop"><Icon name="upload" size={ 32 } />Drop to upload</div> }
		</div>
	);
}
