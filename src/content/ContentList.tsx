import { useCallback, useEffect, useRef, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { href } from '../router';
import { Icon } from '../components/Icon';
import { Notice } from '../ui/forms';
import { Menu } from '../ui/Menu';
import { errorText, fetchList, plain, statusLabel, when, type Kind, type Post, type Summary, type Term } from './types';

type View = 'all' | 'publish' | 'future' | 'draft' | 'pending' | 'private' | 'trash';
type Column = 'author' | 'topics' | 'date';

const views: Array< { id: View; label: string } > = [
	{ id: 'all', label: 'All' },
	{ id: 'publish', label: 'Published' },
	{ id: 'future', label: 'Scheduled' },
	{ id: 'draft', label: 'Drafts' },
	{ id: 'pending', label: 'For review' },
	{ id: 'private', label: 'Private' },
	{ id: 'trash', label: 'Trash' },
];

const columnLabels: Record< Column, string > = { author: 'Author', topics: 'Topics', date: 'Date' };
const PER_PAGE = 20;

function loadColumns( kind: Kind ): Column[] {
	try {
		const saved = JSON.parse( window.localStorage.getItem( 'wpac.columns.' + kind.rest ) ?? 'null' );
		if ( Array.isArray( saved ) ) {
			return saved;
		}
	} catch {
		// Storage can be blocked; the default is fine.
	}
	return kind.topics ? [ 'author', 'topics', 'date' ] : [ 'author', 'date' ];
}

interface Toast {
	text: string;
	undo?: () => Promise< void >;
	tone?: 'ok' | 'error';
}

export function ContentList( { kind, initialView }: { kind: Kind; initialView?: string } ) {
	const [ view, setView ] = useState< View >( () => ( views.some( ( v ) => v.id === initialView ) ? ( initialView as View ) : 'all' ) );
	const [ search, setSearch ] = useState( '' );
	const [ query, setQuery ] = useState( '' );
	const [ category, setCategory ] = useState( 0 );
	const [ author, setAuthor ] = useState( 0 );
	const [ page, setPage ] = useState( 1 );
	const [ items, setItems ] = useState< Post[] | null >( null );
	const [ total, setTotal ] = useState( 0 );
	const [ pages, setPages ] = useState( 0 );
	const [ summary, setSummary ] = useState< Summary | null >( null );
	const [ categories, setCategories ] = useState< Term[] >( [] );
	const [ selected, setSelected ] = useState< number[] >( [] );
	const [ busy, setBusy ] = useState< number[] >( [] );
	const [ error, setError ] = useState( '' );
	const [ toast, setToast ] = useState< Toast | null >( null );
	const [ columns, setColumns ] = useState< Column[] >( () => loadColumns( kind ) );
	const [ reload, setReload ] = useState( 0 );
	const toastTimer = useRef< number >( 0 );

	// Debounce typing in the search box.
	useEffect( () => {
		const t = window.setTimeout( () => {
			setQuery( search.trim() );
			setPage( 1 );
		}, 250 );
		return () => window.clearTimeout( t );
	}, [ search ] );

	useEffect( () => {
		if ( kind.topics ) {
			apiFetch< Term[] >( { path: '/wp/v2/categories?per_page=100&orderby=name&_fields=id,name' } ).then( setCategories ).catch( () => {} );
		}
	}, [ kind ] );

	useEffect( () => {
		apiFetch< Summary >( { path: '/wpac/v1/content-summary?type=' + kind.type } ).then( setSummary ).catch( () => {} );
	}, [ kind, reload ] );

	// Pages show as a tree, unless a search or filter makes that meaningless.
	const tree = kind.hierarchical && ! query && ! author && view !== 'trash';

	useEffect( () => {
		let live = true;
		const params = new URLSearchParams( {
			context: 'edit',
			per_page: String( tree ? 100 : PER_PAGE ),
			page: String( page ),
			_embed: kind.topics ? 'author,wp:term' : 'author',
			status: view === 'all' ? 'publish,future,draft,pending,private' : view,
			orderby: tree ? 'menu_order' : view === 'draft' || view === 'pending' ? 'modified' : 'date',
			order: tree ? 'asc' : 'desc',
		} );
		if ( query ) {
			params.set( 'search', query );
		}
		if ( category ) {
			params.set( 'categories', String( category ) );
		}
		if ( author ) {
			params.set( 'author', String( author ) );
		}
		setError( '' );
		fetchList< Post >( `/wp/v2/${ kind.rest }?${ params }` )
			.then( ( r ) => {
				if ( ! live ) {
					return;
				}
				setItems( tree ? asTree( r.items ) : r.items );
				setTotal( r.total );
				setPages( r.pages );
				setSelected( ( s ) => s.filter( ( id ) => r.items.some( ( p ) => p.id === id ) ) );
			} )
			.catch( ( e ) => live && setError( errorText( e, 'The list could not be loaded.' ) ) );
		return () => {
			live = false;
		};
	}, [ kind, view, query, category, author, page, reload, tree ] );

	const refresh = () => setReload( ( r ) => r + 1 );

	const say = useCallback( ( t: Toast ) => {
		window.clearTimeout( toastTimer.current );
		setToast( t );
		toastTimer.current = window.setTimeout( () => setToast( null ), t.undo ? 8000 : 4000 );
	}, [] );

	/** Runs one action over some posts, then reloads. */
	const run = async ( ids: number[], action: ( id: number ) => Promise< unknown >, done: Toast ) => {
		setBusy( ( b ) => [ ...b, ...ids ] );
		try {
			await Promise.all( ids.map( action ) );
			setSelected( [] );
			say( done );
		} catch ( e ) {
			say( { text: errorText( e ), tone: 'error' } );
		} finally {
			setBusy( ( b ) => b.filter( ( id ) => ! ids.includes( id ) ) );
			refresh();
		}
	};

	const setStatus = ( id: number, status: string ) => apiFetch( { path: `/wp/v2/${ kind.rest }/${ id }`, method: 'POST', data: { status } } );
	const trash = ( id: number ) => apiFetch( { path: `/wp/v2/${ kind.rest }/${ id }`, method: 'DELETE' } );
	const restore = ( id: number ) => apiFetch( { path: `/wpac/v1/content/${ id }/restore`, method: 'POST' } );
	const destroy = ( id: number ) => apiFetch( { path: `/wp/v2/${ kind.rest }/${ id }?force=true`, method: 'DELETE' } );

	const count = ( n: number, what = kind.singular ) => n + ' ' + ( n === 1 ? what : kind.plural );

	const actions = {
		publish: ( ids: number[] ) => run( ids, ( id ) => setStatus( id, 'publish' ), { text: count( ids.length ) + ' published.' } ),
		draft: ( ids: number[] ) => run( ids, ( id ) => setStatus( id, 'draft' ), { text: count( ids.length ) + ' moved to drafts.' } ),
		trash: ( ids: number[] ) => run( ids, trash, {
			text: count( ids.length ) + ' moved to the trash.',
			undo: async () => {
				await Promise.all( ids.map( ( id ) => apiFetch( { path: `/wpac/v1/content/${ id }/restore`, method: 'POST', data: { previous: true } } ) ) );
				refresh();
				say( { text: 'Restored.' } );
			},
		} ),
		restore: ( ids: number[] ) => run( ids, restore, { text: count( ids.length ) + ' restored as drafts.' } ),
		destroy: ( ids: number[] ) => run( ids, destroy, { text: count( ids.length ) + ' deleted for good.' } ),
	};

	const toggleColumn = ( c: Column ) => {
		const next = columns.includes( c ) ? columns.filter( ( x ) => x !== c ) : [ ...columns, c ];
		setColumns( next );
		try {
			window.localStorage.setItem( 'wpac.columns.' + kind.rest, JSON.stringify( next ) );
		} catch {
			// Not saved; it still applies for now.
		}
	};

	const allOnPage = items?.map( ( p ) => p.id ) ?? [];
	const allSelected = allOnPage.length > 0 && allOnPage.every( ( id ) => selected.includes( id ) );
	const inTrash = view === 'trash';
	const filtered = query || category || author;
	const shownColumns = ( Object.keys( columnLabels ) as Column[] ).filter( ( c ) => columns.includes( c ) && ( c !== 'topics' || kind.topics ) );

	return (
		<div className="wpac-list">
			<div className="wpac-list__head">
				<div className="wpac-tabs" role="tablist" aria-label={ 'Filter ' + kind.plural + ' by status' }>
					{ views.map( ( v ) => {
						const n = summary?.counts[ v.id ] ?? 0;
						if ( v.id !== 'all' && v.id !== view && ! n ) {
							return null;
						}
						return (
							<button
								key={ v.id }
								role="tab"
								aria-selected={ view === v.id }
								className={ 'wpac-tab' + ( view === v.id ? ' is-on' : '' ) }
								onClick={ () => {
									setView( v.id );
									setPage( 1 );
									setSelected( [] );
								} }
							>
								{ v.label }
								{ summary && <span className="wpac-tab__n">{ n }</span> }
							</button>
						);
					} ) }
				</div>
				<a className="wpac-btn wpac-btn--primary" href={ href( kind.rest, 'new' ) }>
					<Icon name="plus" size={ 18 } />
					New { kind.singular }
				</a>
			</div>

			<div className="wpac-filters">
				<label className="wpac-searchbox">
					<Icon name="search" size={ 18 } />
					<input type="search" value={ search } onChange={ ( e ) => setSearch( e.target.value ) } placeholder={ 'Search ' + kind.plural } aria-label={ 'Search ' + kind.plural } />
				</label>
				{ kind.topics && categories.length > 0 && (
					<select className="wpac-input wpac-select wpac-filters__select" value={ category } onChange={ ( e ) => {
						setCategory( Number( e.target.value ) );
						setPage( 1 );
					} } aria-label="Category">
						<option value={ 0 }>All categories</option>
						{ categories.map( ( c ) => <option key={ c.id } value={ c.id }>{ plain( c.name ) }</option> ) }
					</select>
				) }
				{ summary && summary.authors.length > 1 && (
					<select className="wpac-input wpac-select wpac-filters__select" value={ author } onChange={ ( e ) => {
						setAuthor( Number( e.target.value ) );
						setPage( 1 );
					} } aria-label="Author">
						<option value={ 0 }>Everyone’s</option>
						{ summary.authors.map( ( a ) => <option key={ a.id } value={ a.id }>{ a.name }</option> ) }
					</select>
				) }
				<Menu label="Columns" icon="columns" align="end">
					{ ( Object.keys( columnLabels ) as Column[] ).filter( ( c ) => c !== 'topics' || kind.topics ).map( ( c ) => (
						<label key={ c } className="wpac-menu__check">
							<input type="checkbox" checked={ columns.includes( c ) } onChange={ () => toggleColumn( c ) } />
							{ columnLabels[ c ] }
						</label>
					) ) }
				</Menu>
			</div>

			{ error && <Notice tone="error">{ error }</Notice> }

			{ selected.length > 0 && (
				<div className="wpac-bulk" role="toolbar" aria-label="Selected">
					<span className="wpac-bulk__n">{ selected.length } selected</span>
					{ inTrash ? (
						<>
							<button className="wpac-btn wpac-btn--ghost" onClick={ () => actions.restore( selected ) }>Restore</button>
							<ConfirmButton label="Delete for good" confirm={ `Delete ${ count( selected.length ) } for good?` } onConfirm={ () => actions.destroy( selected ) } />
						</>
					) : (
						<>
							{ kind.canPublish && <button className="wpac-btn wpac-btn--ghost" onClick={ () => actions.publish( selected ) }>Publish</button> }
							<button className="wpac-btn wpac-btn--ghost" onClick={ () => actions.draft( selected ) }>Move to drafts</button>
							<button className="wpac-btn wpac-btn--ghost wpac-btn--danger" onClick={ () => actions.trash( selected ) }>Trash</button>
						</>
					) }
					<button className="wpac-linkbtn wpac-bulk__clear" onClick={ () => setSelected( [] ) }>Clear</button>
				</div>
			) }

			{ items === null && ! error && <p className="wpac-loading">Loading { kind.plural }…</p> }

			{ items && items.length === 0 && (
				<div className="wpac-empty wpac-empty--inline">
					<h2>{ filtered ? 'Nothing matches' : inTrash ? 'The trash is empty' : 'No ' + kind.plural + ' here yet' }</h2>
					<p>{ filtered ? 'Try other words, or clear the filters.' : inTrash ? 'Trashed ' + kind.plural + ' wait here for 30 days.' : 'Write your first one.' }</p>
					{ ! filtered && ! inTrash && <a className="wpac-btn wpac-btn--primary" href={ href( kind.rest, 'new' ) }>New { kind.singular }</a> }
				</div>
			) }

			{ items && items.length > 0 && (
				<div className="wpac-table" role="table" aria-label={ kind.plural } style={ { '--wpac-cols': shownColumns.length } as React.CSSProperties }>
					<div className="wpac-row wpac-row--head" role="row">
						<span role="columnheader" className="wpac-cell wpac-cell--check">
							<input type="checkbox" checked={ allSelected } aria-label="Select all on this page" onChange={ () => setSelected( allSelected ? [] : allOnPage ) } />
						</span>
						<span role="columnheader" className="wpac-cell wpac-cell--title">Title</span>
						{ shownColumns.map( ( c ) => <span key={ c } role="columnheader" className={ 'wpac-cell wpac-cell--' + c }>{ columnLabels[ c ] }</span> ) }
						<span role="columnheader" className="wpac-cell wpac-cell--actions"><span className="wpac-sr">Actions</span></span>
					</div>
					{ items.map( ( p ) => (
						<Row
							key={ p.id }
							post={ p }
							depth={ tree ? depthOf( p, items ) : 0 }
							kind={ kind }
							columns={ shownColumns }
							selected={ selected.includes( p.id ) }
							busy={ busy.includes( p.id ) }
							onSelect={ () => setSelected( ( s ) => ( s.includes( p.id ) ? s.filter( ( x ) => x !== p.id ) : [ ...s, p.id ] ) ) }
							actions={ actions }
						/>
					) ) }
				</div>
			) }

			{ pages > 1 && (
				<nav className="wpac-pager" aria-label="Pages">
					<button className="wpac-btn wpac-btn--ghost" disabled={ page <= 1 } onClick={ () => setPage( page - 1 ) }>Newer</button>
					<span>Page { page } of { pages } · { total } { total === 1 ? kind.singular : kind.plural }</span>
					<button className="wpac-btn wpac-btn--ghost" disabled={ page >= pages } onClick={ () => setPage( page + 1 ) }>Older</button>
				</nav>
			) }

			{ toast && (
				<div className={ 'wpac-toast' + ( toast.tone === 'error' ? ' is-error' : '' ) } role="status">
					<span>{ toast.text }</span>
					{ toast.undo && (
						<button className="wpac-toast__btn" onClick={ () => {
							const u = toast.undo;
							setToast( null );
							u?.().catch( ( e ) => say( { text: errorText( e ), tone: 'error' } ) );
						} }>Undo</button>
					) }
				</div>
			) }
		</div>
	);
}

type Actions = Record< 'publish' | 'draft' | 'trash' | 'restore' | 'destroy', ( ids: number[] ) => void >;

function Row( { post: p, depth, kind, columns, selected, busy, onSelect, actions }: {
	post: Post;
	depth: number;
	kind: Kind;
	columns: Column[];
	selected: boolean;
	busy: boolean;
	onSelect: () => void;
	actions: Actions;
} ) {
	const title = plain( p.title.rendered ) || '(no title)';
	const terms = ( p._embedded?.[ 'wp:term' ] ?? [] ).flat();
	const authorName = p._embedded?.author?.[ 0 ]?.name ?? '';
	const live = p.status === 'publish' || p.status === 'private';
	const editHref = href( kind.rest, p.id );
	const viewHref = live ? p.link : p.link + ( p.link.includes( '?' ) ? '&' : '?' ) + 'preview=true';

	const rowActions = p.status === 'trash' ? (
		[
			{ label: 'Restore', run: () => actions.restore( [ p.id ] ) },
			{ label: 'Delete for good', run: () => actions.destroy( [ p.id ] ), danger: true, confirm: true },
		]
	) : (
		[
			{ label: live ? 'View' : 'Preview', href: viewHref },
			...( ( p.status === 'draft' || p.status === 'pending' ) && kind.canPublish ? [ { label: 'Publish', run: () => actions.publish( [ p.id ] ) } ] : [] ),
			...( p.status === 'publish' || p.status === 'future' || p.status === 'private' ? [ { label: 'Move to drafts', run: () => actions.draft( [ p.id ] ) } ] : [] ),
			{ label: 'Trash', run: () => actions.trash( [ p.id ] ), danger: true },
		]
	);

	return (
		<div className={ 'wpac-row' + ( selected ? ' is-selected' : '' ) + ( busy ? ' is-busy' : '' ) } role="row">
			<span role="cell" className="wpac-cell wpac-cell--check">
				<input type="checkbox" checked={ selected } onChange={ onSelect } aria-label={ 'Select ' + title } />
			</span>
			<span role="cell" className="wpac-cell wpac-cell--title" style={ depth ? { paddingLeft: 12 + depth * 22 } : undefined }>
				{ depth > 0 && <span className="wpac-row__branch" aria-hidden="true" /> }
				{ p.status === 'trash' ? (
					<span className="wpac-row__title">{ title }</span>
				) : (
					<a className="wpac-row__title" href={ editHref }>{ title }</a>
				) }
				<span className="wpac-row__meta">
					{ p.status !== 'publish' && <span className={ 'wpac-pill wpac-pill--' + p.status }>{ statusLabel[ p.status ] }</span> }
					{ p.sticky && <span className="wpac-pill wpac-pill--pin">Pinned</span> }
					{ p.password && <span className="wpac-pill">Password</span> }
					<span className="wpac-row__phone-when">{ when( p ) }</span>
				</span>
			</span>
			{ columns.map( ( c ) => (
				<span key={ c } role="cell" className={ 'wpac-cell wpac-cell--' + c }>
					{ c === 'author' && authorName }
					{ c === 'topics' && ( terms.length ? terms.map( ( t ) => plain( t.name ) ).join( ', ' ) : <span className="wpac-dim">None</span> ) }
					{ c === 'date' && when( p ) }
				</span>
			) ) }
			<span role="cell" className="wpac-cell wpac-cell--actions">
				<span className="wpac-rowactions">
					{ p.status !== 'trash' && <a className="wpac-act" href={ editHref }>Edit</a> }
					{ rowActions.map( ( a ) => ( 'href' in a && a.href ? (
						<a key={ a.label } className="wpac-act" href={ a.href } target="_blank" rel="noreferrer">{ a.label }</a>
					) : 'confirm' in a && a.confirm ? (
						<ConfirmButton key={ a.label } small label={ a.label } confirm="Sure?" onConfirm={ () => a.run?.() } />
					) : (
						<button key={ a.label } className={ 'wpac-act' + ( 'danger' in a && a.danger ? ' is-danger' : '' ) } onClick={ () => a.run?.() } disabled={ busy }>{ a.label }</button>
					) ) ) }
				</span>
				<span className="wpac-rowmenu">
					<Menu label={ 'Actions for ' + title } icon="more" iconOnly align="end">
						{ p.status !== 'trash' && <a className="wpac-menu__item" href={ editHref }>Edit</a> }
						{ rowActions.map( ( a ) => ( 'href' in a && a.href ? (
							<a key={ a.label } className="wpac-menu__item" href={ a.href } target="_blank" rel="noreferrer">{ a.label }</a>
						) : (
							<button key={ a.label } className={ 'wpac-menu__item' + ( 'danger' in a && a.danger ? ' is-danger' : '' ) } onClick={ () => a.run?.() }>{ a.label }</button>
						) ) ) }
					</Menu>
				</span>
			</span>
		</div>
	);
}

/** A button that asks once more in place, instead of a browser dialog. */
function ConfirmButton( { label, confirm, onConfirm, small }: { label: string; confirm: string; onConfirm: () => void; small?: boolean } ) {
	const [ asking, setAsking ] = useState( false );
	useEffect( () => {
		if ( ! asking ) {
			return;
		}
		const t = window.setTimeout( () => setAsking( false ), 4000 );
		return () => window.clearTimeout( t );
	}, [ asking ] );
	const cls = small ? 'wpac-act is-danger' : 'wpac-btn wpac-btn--ghost wpac-btn--danger';
	return asking ? (
		<button className={ cls + ' is-asking' } onClick={ () => {
			setAsking( false );
			onConfirm();
		} }>{ confirm }</button>
	) : (
		<button className={ cls } onClick={ () => setAsking( true ) }>{ label }</button>
	);
}

/** Parents first, each followed by its children, in menu order then title. */
function asTree( items: Post[] ): Post[] {
	const ids = new Set( items.map( ( p ) => p.id ) );
	const kids = new Map< number, Post[] >();
	for ( const p of items ) {
		const parent = p.parent && ids.has( p.parent ) ? p.parent : 0;
		kids.set( parent, [ ...( kids.get( parent ) ?? [] ), p ] );
	}
	const out: Post[] = [];
	const walk = ( parent: number ) => {
		const list = ( kids.get( parent ) ?? [] ).sort( ( a, b ) => ( a.menu_order ?? 0 ) - ( b.menu_order ?? 0 ) || plain( a.title.rendered ).localeCompare( plain( b.title.rendered ) ) );
		for ( const p of list ) {
			out.push( p );
			walk( p.id );
		}
	};
	walk( 0 );
	return out;
}

function depthOf( p: Post, items: Post[] ): number {
	let depth = 0;
	let cur: Post | undefined = p;
	while ( cur?.parent && depth < 10 ) {
		const parentId: number = cur.parent;
		cur = items.find( ( x ) => x.id === parentId );
		if ( ! cur ) {
			break;
		}
		depth++;
	}
	return depth;
}
