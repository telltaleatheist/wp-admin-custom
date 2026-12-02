import { useEffect, useState } from '@wordpress/element';
import type { Dispatch, SetStateAction } from 'react';
import apiFetch from '@wordpress/api-fetch';
import { config } from '../config';
import { Icon } from '../components/Icon';
import { Toggle } from '../ui/forms';
import { errorText, plain, type Kind, type Post, type Term } from './types';

export type Who = 'everyone' | 'private' | 'password';
export type WhenChoice = 'now' | 'schedule' | 'draft' | 'review';

export interface Draft {
	title: string;
	excerpt: string;
	slug: string;
	password: string;
	sticky: boolean;
	categories: number[];
	tags: number[];
	featured: number;
	comments: 'open' | 'closed';
	who: Who;
	when: WhenChoice;
	/** UTC, "YYYY-MM-DDTHH:MM:SS", for a schedule. */
	dateGmt: string;
	parent: number;
	order: number;
	template: string;
}

type SetDraft = Dispatch< SetStateAction< Draft > >;

interface Props {
	kind: Kind;
	draft: Draft;
	setDraft: SetDraft;
	post: Post | null;
	onTrash?: () => Promise< void >;
}

export function SidePanel( { kind, draft, setDraft, post, onTrash }: Props ) {
	const set = < K extends keyof Draft >( k: K, v: Draft[ K ] ) => setDraft( ( d ) => ( { ...d, [ k ]: v } ) );

	return (
		<div className="wpac-panel">
			<Section title="Who can see it?">
				<Radio name="who" value={ draft.who } onChange={ ( v ) => setDraft( { ...draft, who: v, when: v === 'private' && draft.when === 'schedule' ? 'now' : draft.when } ) } options={ [
					{ value: 'everyone', label: 'Everyone' },
					{ value: 'private', label: 'Only logged-in editors' },
					{ value: 'password', label: 'People with a password' },
				] } />
				{ draft.who === 'password' && (
					<input className="wpac-input wpac-mt-s" value={ draft.password } onChange={ ( e ) => set( 'password', e.target.value ) } placeholder="Password" aria-label="Password" />
				) }
			</Section>

			<Section title="When?">
				<Radio name="when" value={ draft.when } onChange={ ( v ) => setDraft( { ...draft, when: v, dateGmt: v === 'schedule' && ! isFuture( draft.dateGmt ) ? tomorrowNine() : draft.dateGmt } ) } options={ [
					...( kind.canPublish ? [
						{ value: 'now' as const, label: post && ( post.status === 'publish' || post.status === 'private' ) ? 'Live now' : 'Publish now' },
						...( draft.who !== 'private' ? [ { value: 'schedule' as const, label: 'At a set time' } ] : [] ),
					] : [ { value: 'review' as const, label: 'Send for review' } ] ),
					...( kind.canPublish && post?.status === 'pending' ? [ { value: 'review' as const, label: 'Waiting for review' } ] : [] ),
					{ value: 'draft', label: 'Not yet (draft)' },
				] } />
				{ draft.when === 'schedule' && (
					<label className="wpac-panel__date">
						<span>Date and time (your time zone)</span>
						<input
							className="wpac-input"
							type="datetime-local"
							value={ draft.dateGmt ? toLocalInput( draft.dateGmt ) : '' }
							onChange={ ( e ) => set( 'dateGmt', e.target.value ? new Date( e.target.value ).toISOString().slice( 0, 19 ) : '' ) }
						/>
						{ draft.dateGmt && ! isFuture( draft.dateGmt ) && (
							<span className="wpac-field__help is-error">That time has passed, so it would go live straight away.</span>
						) }
					</label>
				) }
			</Section>

			{ kind.pinnable && (
				<Section>
					<Toggle label="Pin to top" help="Shows first on the blog, above newer posts." checked={ draft.sticky } onChange={ ( v ) => set( 'sticky', v ) } />
				</Section>
			) }

			{ kind.hierarchical && (
				<Section title="Where does it sit?" hint="Put it under another page to group them, e.g. Team under About.">
					<Placement kind={ kind } draft={ draft } setDraft={ setDraft } post={ post } />
				</Section>
			) }

			{ kind.topics && (
				<Section title="Topics" hint="Categories are the big sections of your site. Tags are loose labels.">
					<Topics draft={ draft } setDraft={ setDraft } />
				</Section>
			) }

			<Section title="Featured image">
				<Featured id={ draft.featured } onChange={ ( v ) => set( 'featured', v ) } />
			</Section>

			{ kind.excerpt && (
				<Section title="Summary" hint="Shown in lists and search results. Leave empty to use the start of the text.">
					<textarea className="wpac-input wpac-textarea" rows={ 3 } value={ draft.excerpt } onChange={ ( e ) => set( 'excerpt', e.target.value ) } aria-label="Summary" />
				</Section>
			) }

			<Section title="Address">
				<input className="wpac-input" value={ draft.slug } placeholder={ post?.generated_slug ?? 'made from the title' } onChange={ ( e ) => set( 'slug', e.target.value.toLowerCase().replace( /\s+/g, '-' ) ) } aria-label="Address" />
				{ post?.permalink_template && (
					<p className="wpac-panel__url">{ post.permalink_template.replace( /%(postname|pagename)%/, draft.slug || post.generated_slug || '…' ) }</p>
				) }
			</Section>

			<Section>
				<Toggle label="Allow comments" checked={ draft.comments === 'open' } onChange={ ( v ) => set( 'comments', v ? 'open' : 'closed' ) } />
			</Section>

			{ onTrash && <TrashButton onTrash={ onTrash } /> }
		</div>
	);
}

function Section( { title, hint, children }: { title?: string; hint?: string; children: React.ReactNode } ) {
	return (
		<section className="wpac-panel__section">
			{ title && <h3 className="wpac-panel__title">{ title }</h3> }
			{ hint && <p className="wpac-field__help wpac-panel__hint">{ hint }</p> }
			{ children }
		</section>
	);
}

function Radio< T extends string >( { name, value, options, onChange }: { name: string; value: T; options: Array< { value: T; label: string } >; onChange: ( v: T ) => void } ) {
	return (
		<div className="wpac-radios" role="radiogroup">
			{ options.map( ( o ) => (
				<label key={ o.value } className={ 'wpac-radio' + ( o.value === value ? ' is-on' : '' ) }>
					<input type="radio" name={ name } checked={ o.value === value } onChange={ () => onChange( o.value ) } />
					{ o.label }
				</label>
			) ) }
		</div>
	);
}

function isFuture( gmt: string ): boolean {
	return !! gmt && new Date( gmt + 'Z' ).getTime() > Date.now();
}

function tomorrowNine(): string {
	const d = new Date();
	d.setDate( d.getDate() + 1 );
	d.setHours( 9, 0, 0, 0 );
	return d.toISOString().slice( 0, 19 );
}

function toLocalInput( gmt: string ): string {
	const d = new Date( gmt + 'Z' );
	const pad = ( n: number ) => String( n ).padStart( 2, '0' );
	return `${ d.getFullYear() }-${ pad( d.getMonth() + 1 ) }-${ pad( d.getDate() ) }T${ pad( d.getHours() ) }:${ pad( d.getMinutes() ) }`;
}

/** Categories and tags in one box. */
function Topics( { draft, setDraft }: { draft: Draft; setDraft: SetDraft } ) {
	const [ cats, setCats ] = useState< Term[] >( [] );
	const [ tagNames, setTagNames ] = useState< Record< number, string > >( {} );
	const [ input, setInput ] = useState( '' );
	const [ suggest, setSuggest ] = useState< Term[] >( [] );
	const [ newCat, setNewCat ] = useState< string | null >( null );
	const [ error, setError ] = useState( '' );

	useEffect( () => {
		apiFetch< Term[] >( { path: '/wp/v2/categories?per_page=100&orderby=name&_fields=id,name' } ).then( setCats ).catch( () => {} );
	}, [] );

	useEffect( () => {
		const missing = draft.tags.filter( ( t ) => ! tagNames[ t ] );
		if ( missing.length ) {
			apiFetch< Term[] >( { path: '/wp/v2/tags?_fields=id,name&include=' + missing.join( ',' ) } )
				.then( ( ts ) => setTagNames( ( n ) => ( { ...n, ...Object.fromEntries( ts.map( ( t ) => [ t.id, plain( t.name ) ] ) ) } ) ) )
				.catch( () => {} );
		}
	}, [ draft.tags ] ); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect( () => {
		const q = input.trim();
		if ( ! q ) {
			setSuggest( [] );
			return;
		}
		let live = true;
		const t = window.setTimeout( () => {
			apiFetch< Term[] >( { path: '/wp/v2/tags?_fields=id,name&per_page=6&search=' + encodeURIComponent( q ) } )
				.then( ( r ) => live && setSuggest( r ) )
				.catch( () => {} );
		}, 200 );
		return () => {
			live = false;
			window.clearTimeout( t );
		};
	}, [ input ] );

	const addTag = async ( name: string, existing?: Term ) => {
		setError( '' );
		let term = existing ?? suggest.find( ( s ) => plain( s.name ).toLowerCase() === name.toLowerCase() );
		try {
			if ( ! term ) {
				term = await apiFetch< Term >( { path: '/wp/v2/tags', method: 'POST', data: { name } } );
			}
		} catch ( e ) {
			// Core answers "term_exists" with the id when the tag is already there.
			const data = ( e as { data?: { term_id?: number } } ).data;
			if ( data?.term_id ) {
				term = { id: data.term_id, name };
			} else {
				setError( errorText( e ) );
				return;
			}
		}
		const id = term.id;
		setTagNames( ( n ) => ( { ...n, [ id ]: plain( term!.name ) } ) );
		setDraft( ( d ) => ( d.tags.includes( id ) ? d : { ...d, tags: [ ...d.tags, id ] } ) );
		setInput( '' );
		setSuggest( [] );
	};

	const addCategory = async () => {
		const name = ( newCat ?? '' ).trim();
		if ( ! name ) {
			return;
		}
		try {
			const c = await apiFetch< Term >( { path: '/wp/v2/categories', method: 'POST', data: { name } } );
			setCats( [ ...cats, c ].sort( ( a, b ) => a.name.localeCompare( b.name ) ) );
			setDraft( ( d ) => ( { ...d, categories: [ ...d.categories, c.id ] } ) );
			setNewCat( null );
		} catch ( e ) {
			setError( errorText( e ) );
		}
	};

	const toggleCat = ( id: number ) => setDraft( ( d ) => ( {
		...d,
		categories: d.categories.includes( id ) ? d.categories.filter( ( x ) => x !== id ) : [ ...d.categories, id ],
	} ) );

	return (
		<div className="wpac-topics">
			<div className="wpac-topics__cats">
				{ cats.map( ( c ) => (
					<label key={ c.id } className={ 'wpac-chip' + ( draft.categories.includes( c.id ) ? ' is-on' : '' ) }>
						<input type="checkbox" checked={ draft.categories.includes( c.id ) } onChange={ () => toggleCat( c.id ) } />
						{ draft.categories.includes( c.id ) && <Icon name="check" size={ 14 } /> }
						{ plain( c.name ) }
					</label>
				) ) }
				{ config.can.manageTerms && ( newCat === null ? (
					<button className="wpac-chip wpac-chip--add" onClick={ () => setNewCat( '' ) }><Icon name="plus" size={ 14 } />Category</button>
				) : (
					<span className="wpac-inline">
						<input className="wpac-input wpac-input--s" autoFocus value={ newCat } onChange={ ( e ) => setNewCat( e.target.value ) } onKeyDown={ ( e ) => {
							if ( e.key === 'Enter' ) {
								addCategory();
							} else if ( e.key === 'Escape' ) {
								setNewCat( null );
							}
						} } placeholder="New category" aria-label="New category" />
						<button className="wpac-btn wpac-btn--ghost" onClick={ addCategory }>Add</button>
					</span>
				) ) }
			</div>
			<div className="wpac-tags">
				{ draft.tags.map( ( t ) => (
					<span key={ t } className="wpac-tag">
						#{ tagNames[ t ] ?? '…' }
						<button aria-label={ 'Remove tag ' + ( tagNames[ t ] ?? '' ) } onClick={ () => setDraft( ( d ) => ( { ...d, tags: d.tags.filter( ( x ) => x !== t ) } ) ) }><Icon name="close" size={ 12 } /></button>
					</span>
				) ) }
				<input
					className="wpac-tags__input"
					value={ input }
					onChange={ ( e ) => setInput( e.target.value.replace( ',', '' ) ) }
					onKeyDown={ ( e ) => {
						if ( ( e.key === 'Enter' || e.key === ',' ) && input.trim() ) {
							e.preventDefault();
							addTag( input.trim() );
						} else if ( e.key === 'Backspace' && ! input && draft.tags.length ) {
							setDraft( ( d ) => ( { ...d, tags: d.tags.slice( 0, -1 ) } ) );
						}
					} }
					placeholder={ draft.tags.length ? 'Add a tag' : 'Add tags, then Enter' }
					aria-label="Add a tag"
				/>
			</div>
			{ suggest.length > 0 && (
				<div className="wpac-suggest">
					{ suggest.filter( ( s ) => ! draft.tags.includes( s.id ) ).map( ( s ) => (
						<button key={ s.id } className="wpac-suggest__item" onClick={ () => addTag( plain( s.name ), s ) }>#{ plain( s.name ) }</button>
					) ) }
				</div>
			) }
			{ error && <p className="wpac-field__help is-error">{ error }</p> }
		</div>
	);
}

interface Media {
	id: number;
	source_url: string;
	alt_text: string;
	media_details?: { sizes?: Record< string, { source_url: string } > };
}

const thumb = ( m: Media ) => m.media_details?.sizes?.medium?.source_url ?? m.media_details?.sizes?.thumbnail?.source_url ?? m.source_url;

function Featured( { id, onChange }: { id: number; onChange: ( id: number ) => void } ) {
	const [ media, setMedia ] = useState< Media | null >( null );
	const [ picking, setPicking ] = useState( false );
	const [ library, setLibrary ] = useState< Media[] | null >( null );
	const [ uploading, setUploading ] = useState( false );
	const [ error, setError ] = useState( '' );

	useEffect( () => {
		if ( ! id ) {
			setMedia( null );
			return;
		}
		apiFetch< Media >( { path: `/wp/v2/media/${ id }?_fields=id,source_url,alt_text,media_details` } ).then( setMedia ).catch( () => setMedia( null ) );
	}, [ id ] );

	useEffect( () => {
		if ( picking && ! library ) {
			apiFetch< Media[] >( { path: '/wp/v2/media?media_type=image&per_page=24&_fields=id,source_url,alt_text,media_details' } ).then( setLibrary ).catch( ( e ) => setError( errorText( e ) ) );
		}
	}, [ picking, library ] );

	const upload = async ( file: File ) => {
		setUploading( true );
		setError( '' );
		try {
			const body = new FormData();
			body.append( 'file', file, file.name );
			const m = await apiFetch< Media >( { path: '/wp/v2/media', method: 'POST', body } );
			setLibrary( ( l ) => [ m, ...( l ?? [] ) ] );
			onChange( m.id );
			setPicking( false );
		} catch ( e ) {
			setError( errorText( e, 'The upload failed.' ) );
		} finally {
			setUploading( false );
		}
	};

	return (
		<div className="wpac-featured">
			{ media ? (
				<div className="wpac-featured__current">
					<img src={ thumb( media ) } alt={ media.alt_text } />
					<div className="wpac-inline">
						<button className="wpac-btn wpac-btn--ghost" onClick={ () => setPicking( ! picking ) }>Change</button>
						<button className="wpac-btn wpac-btn--ghost" onClick={ () => onChange( 0 ) }>Remove</button>
					</div>
				</div>
			) : (
				<button className="wpac-featured__empty" onClick={ () => setPicking( ! picking ) }>
					<Icon name="image" size={ 22 } />
					Choose an image
				</button>
			) }
			{ picking && (
				<div className="wpac-picker">
					{ config.can.upload && (
						<label className="wpac-btn wpac-btn--ghost wpac-picker__upload">
							<Icon name="upload" size={ 16 } />
							{ uploading ? 'Uploading…' : 'Upload from this device' }
							<input type="file" accept="image/*" hidden onChange={ ( e ) => e.target.files?.[ 0 ] && upload( e.target.files[ 0 ] ) } />
						</label>
					) }
					{ library === null ? <p className="wpac-loading">Loading images…</p> : library.length === 0 ? <p className="wpac-field__help">No images yet.</p> : (
						<div className="wpac-picker__grid">
							{ library.map( ( m ) => (
								<button key={ m.id } className={ 'wpac-picker__item' + ( m.id === id ? ' is-on' : '' ) } onClick={ () => {
									onChange( m.id );
									setPicking( false );
								} } aria-label={ m.alt_text || 'Image ' + m.id }>
									<img src={ thumb( m ) } alt="" loading="lazy" />
								</button>
							) ) }
						</div>
					) }
				</div>
			) }
			{ error && <p className="wpac-field__help is-error">{ error }</p> }
		</div>
	);
}

function TrashButton( { onTrash }: { onTrash: () => Promise< void > } ) {
	const [ asking, setAsking ] = useState( false );
	const [ error, setError ] = useState( '' );
	return (
		<section className="wpac-panel__section wpac-panel__trash">
			{ asking ? (
				<span className="wpac-inline">
					<button className="wpac-btn wpac-btn--danger-solid" onClick={ () => onTrash().catch( ( e ) => setError( errorText( e ) ) ) }>Yes, move to trash</button>
					<button className="wpac-btn wpac-btn--ghost" onClick={ () => setAsking( false ) }>Keep it</button>
				</span>
			) : (
				<button className="wpac-linkbtn is-danger" onClick={ () => setAsking( true ) }>Move to trash</button>
			) }
			{ error && <p className="wpac-field__help is-error">{ error }</p> }
		</section>
	);
}

interface PageItem {
	id: number;
	parent: number;
	title: { rendered: string };
}

/** Parent page, order and template. */
function Placement( { kind, draft, setDraft, post }: { kind: Kind; draft: Draft; setDraft: SetDraft; post: Post | null } ) {
	const [ pages, setPages ] = useState< PageItem[] >( [] );
	const [ templates, setTemplates ] = useState< Array< { slug: string; name: string } > >( [] );

	useEffect( () => {
		apiFetch< PageItem[] >( { path: `/wp/v2/${ kind.rest }?context=edit&per_page=100&status=publish,draft,private,future,pending&orderby=title&order=asc&_fields=id,parent,title` } ).then( setPages ).catch( () => {} );
		apiFetch< { templates: Array< { slug: string; name: string } > } >( { path: '/wpac/v1/content-summary?type=' + kind.type } ).then( ( r ) => setTemplates( r.templates ) ).catch( () => {} );
	}, [ kind ] );

	// A page can't sit under itself or under one of its own children.
	const blocked = new Set< number >();
	if ( post ) {
		blocked.add( post.id );
		let grew = true;
		while ( grew ) {
			grew = false;
			for ( const p of pages ) {
				if ( blocked.has( p.parent ) && ! blocked.has( p.id ) ) {
					blocked.add( p.id );
					grew = true;
				}
			}
		}
	}

	return (
		<div className="wpac-stack wpac-stack--s">
			<select className="wpac-input wpac-select" value={ draft.parent } onChange={ ( e ) => {
				const v = Number( e.target.value );
				setDraft( ( d ) => ( { ...d, parent: v } ) );
			} } aria-label="Parent page">
				<option value={ 0 }>At the top level</option>
				{ pages.filter( ( p ) => ! blocked.has( p.id ) ).map( ( p ) => (
					<option key={ p.id } value={ p.id }>Under: { plain( p.title.rendered ) || '(no title)' }</option>
				) ) }
			</select>
			<label className="wpac-panel__date">
				<span>Order among its neighbours (lower comes first)</span>
				<input className="wpac-input" type="number" value={ draft.order } onChange={ ( e ) => {
					const v = Number( e.target.value ) || 0;
					setDraft( ( d ) => ( { ...d, order: v } ) );
				} } />
			</label>
			{ templates.length > 0 && (
				<label className="wpac-panel__date">
					<span>Template</span>
					<select className="wpac-input wpac-select" value={ draft.template } onChange={ ( e ) => {
						const v = e.target.value;
						setDraft( ( d ) => ( { ...d, template: v } ) );
					} }>
						<option value="">The theme’s default</option>
						{ templates.map( ( t ) => <option key={ t.slug } value={ t.slug }>{ t.name }</option> ) }
					</select>
				</label>
			) }
		</div>
	);
}
