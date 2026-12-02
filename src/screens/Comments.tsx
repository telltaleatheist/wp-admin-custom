import { useCallback, useEffect, useRef, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { href, useRoute } from '../router';
import { Icon } from '../components/Icon';
import { Notice } from '../ui/forms';
import { errorText, fetchList, plain } from '../content/types';

type View = 'hold' | 'approve' | 'spam' | 'trash';
/** What the comments REST API calls each state when setting it. */
const setTo: Record< View, string > = { hold: 'hold', approve: 'approved', spam: 'spam', trash: 'trash' };

const views: Array< { id: View; label: string } > = [
	{ id: 'hold', label: 'Waiting' },
	{ id: 'approve', label: 'Approved' },
	{ id: 'spam', label: 'Spam' },
	{ id: 'trash', label: 'Trash' },
];

interface Comment {
	id: number;
	post: number;
	parent: number;
	author_name: string;
	author_email?: string;
	author_url: string;
	date: string;
	content: { rendered: string };
	status: string;
	link: string;
	author_avatar_urls?: Record< string, string >;
	_embedded?: { up?: Array< { id: number; type: string; title: { rendered: string } } > };
}

const PER_PAGE = 20;
const fmt = new Intl.DateTimeFormat( undefined, { dateStyle: 'medium', timeStyle: 'short' } );

export function Comments() {
	const [ , sub, arg ] = useRoute();
	const [ view, setView ] = useState< View >( sub === 'status' && views.some( ( v ) => v.id === arg ) ? ( arg as View ) : 'hold' );
	const [ items, setItems ] = useState< Comment[] | null >( null );
	const [ counts, setCounts ] = useState< Record< View, number > | null >( null );
	const [ search, setSearch ] = useState( '' );
	const [ query, setQuery ] = useState( '' );
	const [ page, setPage ] = useState( 1 );
	const [ pages, setPages ] = useState( 0 );
	const [ selected, setSelected ] = useState< number[] >( [] );
	const [ replying, setReplying ] = useState< number | null >( null );
	const [ error, setError ] = useState( '' );
	const [ toast, setToast ] = useState< { text: string; undo?: () => Promise< void >; tone?: 'error' } | null >( null );
	const [ reload, setReload ] = useState( 0 );
	const timer = useRef( 0 );

	useEffect( () => {
		const t = window.setTimeout( () => {
			setQuery( search.trim() );
			setPage( 1 );
		}, 250 );
		return () => window.clearTimeout( t );
	}, [ search ] );

	useEffect( () => {
		apiFetch< Record< View, number > >( { path: '/wpac/v1/comment-counts' } ).then( setCounts ).catch( () => {} );
	}, [ reload ] );

	useEffect( () => {
		let live = true;
		const params = new URLSearchParams( { context: 'edit', status: view, per_page: String( PER_PAGE ), page: String( page ), _embed: 'up' } );
		if ( query ) {
			params.set( 'search', query );
		}
		fetchList< Comment >( '/wp/v2/comments?' + params )
			.then( ( r ) => {
				if ( live ) {
					setItems( r.items );
					setPages( r.pages );
					setSelected( ( s ) => s.filter( ( id ) => r.items.some( ( c ) => c.id === id ) ) );
				}
			} )
			.catch( ( e ) => live && setError( errorText( e ) ) );
		return () => {
			live = false;
		};
	}, [ view, query, page, reload ] );

	const refresh = () => setReload( ( r ) => r + 1 );
	const say = useCallback( ( t: { text: string; undo?: () => Promise< void >; tone?: 'error' } ) => {
		window.clearTimeout( timer.current );
		setToast( t );
		timer.current = window.setTimeout( () => setToast( null ), t.undo ? 8000 : 4000 );
	}, [] );

	const setStatus = ( id: number, status: string ) => apiFetch( { path: `/wp/v2/comments/${ id }`, method: 'POST', data: { status } } );

	/** Moves comments to another state; Undo puts them back where they were. */
	const move = async ( ids: number[], to: View | 'delete', text: string ) => {
		const from = view;
		try {
			if ( to === 'delete' ) {
				await Promise.all( ids.map( ( id ) => apiFetch( { path: `/wp/v2/comments/${ id }?force=true`, method: 'DELETE' } ) ) );
				say( { text } );
			} else {
				await Promise.all( ids.map( ( id ) => setStatus( id, setTo[ to ] ) ) );
				say( {
					text,
					undo: async () => {
						await Promise.all( ids.map( ( id ) => setStatus( id, setTo[ from ] ) ) );
						refresh();
						say( { text: 'Undone.' } );
					},
				} );
			}
			setSelected( [] );
		} catch ( e ) {
			say( { text: errorText( e ), tone: 'error' } );
		} finally {
			refresh();
		}
	};

	const n = ( ids: number[] ) => ( ids.length === 1 ? 'Comment' : ids.length + ' comments' );
	const act = {
		approve: ( ids: number[] ) => move( ids, 'approve', n( ids ) + ' approved.' ),
		unapprove: ( ids: number[] ) => move( ids, 'hold', n( ids ) + ' moved back to Waiting.' ),
		spam: ( ids: number[] ) => move( ids, 'spam', n( ids ) + ' marked as spam.' ),
		notSpam: ( ids: number[] ) => move( ids, 'hold', n( ids ) + ' moved to Waiting.' ),
		trash: ( ids: number[] ) => move( ids, 'trash', n( ids ) + ' moved to the trash.' ),
		restore: ( ids: number[] ) => move( ids, 'hold', n( ids ) + ' restored to Waiting.' ),
		destroy: ( ids: number[] ) => move( ids, 'delete', n( ids ) + ' deleted for good.' ),
	};

	const reply = async ( c: Comment, text: string ) => {
		await apiFetch( { path: '/wp/v2/comments', method: 'POST', data: { post: c.post, parent: c.id, content: text } } );
		// Answering a waiting comment approves it, as in wp-admin.
		if ( view === 'hold' ) {
			await setStatus( c.id, 'approved' );
		}
		setReplying( null );
		say( { text: view === 'hold' ? 'Replied, and the comment is approved.' : 'Reply posted.' } );
		refresh();
	};

	const allIds = items?.map( ( c ) => c.id ) ?? [];
	const allSelected = allIds.length > 0 && allIds.every( ( id ) => selected.includes( id ) );

	return (
		<div className="wpac-list">
			<div className="wpac-list__head">
				<div className="wpac-tabs" role="tablist" aria-label="Filter comments">
					{ views.map( ( v ) => (
						<button key={ v.id } role="tab" aria-selected={ view === v.id } className={ 'wpac-tab' + ( view === v.id ? ' is-on' : '' ) } onClick={ () => {
							setView( v.id );
							setPage( 1 );
							setSelected( [] );
							setItems( null );
						} }>
							{ v.label }
							{ counts && <span className="wpac-tab__n">{ counts[ v.id ] }</span> }
						</button>
					) ) }
				</div>
			</div>

			<div className="wpac-filters">
				<label className="wpac-searchbox">
					<Icon name="search" size={ 18 } />
					<input type="search" value={ search } onChange={ ( e ) => setSearch( e.target.value ) } placeholder="Search comments" aria-label="Search comments" />
				</label>
				{ items && items.length > 0 && (
					<label className="wpac-btn wpac-btn--ghost wpac-selectall">
						<input type="checkbox" checked={ allSelected } onChange={ () => setSelected( allSelected ? [] : allIds ) } />
						Select all
					</label>
				) }
			</div>

			{ error && <Notice tone="error">{ error }</Notice> }

			{ selected.length > 0 && (
				<div className="wpac-bulk" role="toolbar" aria-label="Selected">
					<span className="wpac-bulk__n">{ selected.length } selected</span>
					{ view === 'hold' && <button className="wpac-btn wpac-btn--ghost" onClick={ () => act.approve( selected ) }>Approve</button> }
					{ view === 'approve' && <button className="wpac-btn wpac-btn--ghost" onClick={ () => act.unapprove( selected ) }>Unapprove</button> }
					{ ( view === 'hold' || view === 'approve' ) && (
						<>
							<button className="wpac-btn wpac-btn--ghost" onClick={ () => act.spam( selected ) }>Spam</button>
							<button className="wpac-btn wpac-btn--ghost wpac-btn--danger" onClick={ () => act.trash( selected ) }>Trash</button>
						</>
					) }
					{ view === 'spam' && <button className="wpac-btn wpac-btn--ghost" onClick={ () => act.notSpam( selected ) }>Not spam</button> }
					{ view === 'trash' && <button className="wpac-btn wpac-btn--ghost" onClick={ () => act.restore( selected ) }>Restore</button> }
					{ ( view === 'spam' || view === 'trash' ) && <button className="wpac-btn wpac-btn--ghost wpac-btn--danger" onClick={ () => act.destroy( selected ) }>Delete for good</button> }
					<button className="wpac-linkbtn wpac-bulk__clear" onClick={ () => setSelected( [] ) }>Clear</button>
				</div>
			) }

			{ items === null && ! error && <p className="wpac-loading">Loading comments…</p> }
			{ items && items.length === 0 && (
				<div className="wpac-empty wpac-empty--inline">
					<h2>{ query ? 'Nothing matches' : view === 'hold' ? 'Nothing waiting' : 'Nothing here' }</h2>
					<p>{ view === 'hold' && ! query ? 'New comments that need approval show up here.' : 'Try another tab or other words.' }</p>
				</div>
			) }

			{ items && items.length > 0 && (
				<ul className="wpac-comments">
					{ items.map( ( c ) => (
						<CommentCard
							key={ c.id }
							c={ c }
							view={ view }
							selected={ selected.includes( c.id ) }
							onSelect={ () => setSelected( ( s ) => ( s.includes( c.id ) ? s.filter( ( x ) => x !== c.id ) : [ ...s, c.id ] ) ) }
							act={ act }
							replying={ replying === c.id }
							setReplying={ ( on ) => setReplying( on ? c.id : null ) }
							onReply={ ( t ) => reply( c, t ) }
						/>
					) ) }
				</ul>
			) }

			{ pages > 1 && (
				<nav className="wpac-pager" aria-label="Pages">
					<button className="wpac-btn wpac-btn--ghost" disabled={ page <= 1 } onClick={ () => setPage( page - 1 ) }>Newer</button>
					<span>Page { page } of { pages }</span>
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

type Acts = Record< 'approve' | 'unapprove' | 'spam' | 'notSpam' | 'trash' | 'restore' | 'destroy', ( ids: number[] ) => void >;

function CommentCard( { c, view, selected, onSelect, act, replying, setReplying, onReply }: {
	c: Comment;
	view: View;
	selected: boolean;
	onSelect: () => void;
	act: Acts;
	replying: boolean;
	setReplying: ( on: boolean ) => void;
	onReply: ( text: string ) => Promise< void >;
} ) {
	const post = c._embedded?.up?.[ 0 ];
	const postRoute = post && ( post.type === 'post' || post.type === 'page' ) ? href( post.type + 's', post.id ) : undefined;
	const ids = [ c.id ];
	const [ asking, setAsking ] = useState( false );

	return (
		<li className={ 'wpac-comment' + ( selected ? ' is-selected' : '' ) + ( view === 'hold' ? ' is-waiting' : '' ) }>
			<input className="wpac-comment__check" type="checkbox" checked={ selected } onChange={ onSelect } aria-label={ 'Select comment by ' + c.author_name } />
			<div className="wpac-comment__body">
				<div className="wpac-comment__who">
					{ c.author_avatar_urls?.[ '48' ] && <img className="wpac-avatar" src={ c.author_avatar_urls[ '48' ] } alt="" width={ 32 } height={ 32 } /> }
					<span>
						<strong>{ c.author_name || 'Anonymous' }</strong>
						<span className="wpac-comment__meta">
							{ c.author_email && <span>{ c.author_email }</span> }
							<span>{ fmt.format( new Date( c.date ) ) }</span>
						</span>
					</span>
				</div>
				{ post && (
					<p className="wpac-comment__on">
						{ c.parent ? 'Reply on ' : 'On ' }
						{ postRoute ? <a href={ postRoute }>{ plain( post.title.rendered ) || '(no title)' }</a> : plain( post.title.rendered ) }
					</p>
				) }
				<div className="wpac-comment__text" dangerouslySetInnerHTML={ { __html: c.content.rendered } } />
				<div className="wpac-comment__actions">
					{ view === 'hold' && <button className="wpac-act is-good" onClick={ () => act.approve( ids ) }><Icon name="check" size={ 15 } />Approve</button> }
					{ view === 'approve' && <button className="wpac-act" onClick={ () => act.unapprove( ids ) }>Unapprove</button> }
					{ ( view === 'hold' || view === 'approve' ) && (
						<>
							<button className="wpac-act" onClick={ () => setReplying( ! replying ) } aria-expanded={ replying }>Reply</button>
							<button className="wpac-act" onClick={ () => act.spam( ids ) }>Spam</button>
							<button className="wpac-act is-danger" onClick={ () => act.trash( ids ) }>Trash</button>
						</>
					) }
					{ view === 'spam' && <button className="wpac-act" onClick={ () => act.notSpam( ids ) }>Not spam</button> }
					{ view === 'trash' && <button className="wpac-act" onClick={ () => act.restore( ids ) }>Restore</button> }
					{ ( view === 'spam' || view === 'trash' ) && (
						asking
							? <button className="wpac-act is-asking" onClick={ () => act.destroy( ids ) }>Sure? Delete for good</button>
							: <button className="wpac-act is-danger" onClick={ () => setAsking( true ) }>Delete for good</button>
					) }
					{ view === 'approve' && <a className="wpac-act" href={ c.link } target="_blank" rel="noreferrer">View</a> }
				</div>
				{ replying && <ReplyBox name={ c.author_name } onCancel={ () => setReplying( false ) } onSend={ onReply } approving={ view === 'hold' } /> }
			</div>
		</li>
	);
}

function ReplyBox( { name, onCancel, onSend, approving }: { name: string; onCancel: () => void; onSend: ( t: string ) => Promise< void >; approving: boolean } ) {
	const [ text, setText ] = useState( '' );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const send = async () => {
		setBusy( true );
		setError( '' );
		try {
			await onSend( text.trim() );
		} catch ( e ) {
			setError( errorText( e ) );
			setBusy( false );
		}
	};
	return (
		<div className="wpac-reply">
			<textarea className="wpac-input wpac-textarea" autoFocus rows={ 3 } value={ text } onChange={ ( e ) => setText( e.target.value ) } placeholder={ 'Reply to ' + ( name || 'this comment' ) } aria-label="Reply" onKeyDown={ ( e ) => {
				if ( ( e.metaKey || e.ctrlKey ) && e.key === 'Enter' && text.trim() ) {
					send();
				}
			} } />
			<div className="wpac-inline">
				<button className="wpac-btn wpac-btn--primary" onClick={ send } disabled={ busy || ! text.trim() }>{ busy ? 'Sending…' : approving ? 'Approve and reply' : 'Reply' }</button>
				<button className="wpac-btn wpac-btn--ghost" onClick={ onCancel }>Cancel</button>
			</div>
			{ error && <p className="wpac-field__help is-error">{ error }</p> }
		</div>
	);
}
