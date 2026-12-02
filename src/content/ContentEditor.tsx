import { useCallback, useEffect, useMemo, useRef, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { parse, serialize, rawHandler } from '@wordpress/blocks';
import { BlockCanvas, BlockEditorProvider, BlockInspector, BlockEditorKeyboardShortcuts, BlockList } from '@wordpress/block-editor';
import { Popover, SlotFillProvider } from '@wordpress/components';
import { ShortcutProvider } from '@wordpress/keyboard-shortcuts';
import { href } from '../router';
import { wpAdminUrl } from '../config';
import { Icon } from '../components/Icon';
import { Notice } from '../ui/forms';
import { ensureBlocks, loadEditorSettings, type EditorSettings } from './blocks';
import { SidePanel, type Draft, type Who, type WhenChoice } from './SidePanel';
import { errorText, type Kind, type Post, type Status } from './types';

type Block = ReturnType< typeof parse >[ number ];

const AUTOSAVE_MS = 30000;

function toDraft( p: Post | null ): Draft {
	if ( ! p ) {
		return {
			title: '', excerpt: '', slug: '', password: '', sticky: false, categories: [], tags: [],
			featured: 0, comments: 'open', who: 'everyone', when: 'draft', dateGmt: '',
			parent: 0, order: 0, template: '',
		};
	}
	let who: Who = 'everyone';
	if ( p.status === 'private' ) {
		who = 'private';
	} else if ( p.password ) {
		who = 'password';
	}
	let when: WhenChoice = 'now';
	if ( p.status === 'future' ) {
		when = 'schedule';
	} else if ( p.status === 'pending' ) {
		when = 'review';
	} else if ( p.status === 'draft' || p.status === 'auto-draft' ) {
		when = 'draft';
	}
	return {
		title: p.title.raw,
		excerpt: p.excerpt?.raw ?? '',
		slug: p.slug,
		password: p.password,
		sticky: !! p.sticky,
		categories: p.categories ?? [],
		tags: p.tags ?? [],
		featured: p.featured_media ?? 0,
		comments: p.comment_status,
		who,
		when,
		dateGmt: p.date_gmt ?? '',
		parent: p.parent ?? 0,
		order: p.menu_order ?? 0,
		template: p.template ?? '',
	};
}

/** The status a save asks for, from the two plain questions. */
export function targetStatus( d: Draft ): Status {
	if ( d.when === 'draft' ) {
		return 'draft';
	}
	if ( d.when === 'review' ) {
		return 'pending';
	}
	if ( d.who === 'private' ) {
		return 'private';
	}
	return d.when === 'schedule' ? 'future' : 'publish';
}

const isLive = ( s: Status | undefined ) => s === 'publish' || s === 'private' || s === 'future';

export function ContentEditor( { kind, id }: { kind: Kind; id: number | null } ) {
	const [ postId, setPostId ] = useState< number | null >( id );
	const [ post, setPost ] = useState< Post | null >( null );
	const [ loaded, setLoaded ] = useState( id === null );
	const [ settings, setSettings ] = useState< EditorSettings | null >( null );
	const [ blocks, setBlocks ] = useState< Block[] >( [] );
	const [ classic, setClassic ] = useState( false );
	const [ draft, setDraft ] = useState< Draft >( toDraft( null ) );
	const [ saved, setSaved ] = useState< Draft >( toDraft( null ) );
	const [ contentDirty, setContentDirty ] = useState( false );
	const [ saving, setSaving ] = useState< false | 'save' | 'auto' >( false );
	const [ message, setMessage ] = useState< { tone: 'ok' | 'error' | 'info'; text: string } | null >( null );
	const [ tab, setTab ] = useState< 'post' | 'block' >( 'post' );
	const [ panelOpen, setPanelOpen ] = useState( () => window.innerWidth > 1100 );
	const history = useRef< { past: Block[][]; future: Block[][] } >( { past: [], future: [] } );

	// Load the post, the editor settings and the blocks.
	useEffect( () => {
		ensureBlocks();
		let live = true;
		loadEditorSettings( id ?? 0 ).then( ( s ) => live && setSettings( s ) ).catch( ( e ) => live && setMessage( { tone: 'error', text: errorText( e ) } ) );
		if ( id !== null ) {
			apiFetch< Post >( { path: `/wp/v2/${ kind.rest }/${ id }?context=edit` } )
				.then( ( p ) => {
					if ( ! live ) {
						return;
					}
					setPost( p );
					const d = toDraft( p );
					setDraft( d );
					setSaved( d );
					const raw = p.content.raw ?? '';
					if ( raw.trim() && ! raw.includes( '<!-- wp:' ) ) {
						setClassic( true );
					} else {
						setBlocks( parse( raw ) );
					}
					setLoaded( true );
				} )
				.catch( ( e ) => live && setMessage( { tone: 'error', text: errorText( e, 'This ' + kind.singular + ' could not be opened.' ) } ) );
		}
		return () => {
			live = false;
		};
	}, [ kind, id ] );

	const fieldsDirty = useMemo( () => JSON.stringify( draft ) !== JSON.stringify( saved ), [ draft, saved ] );
	const dirty = fieldsDirty || contentDirty;

	const payload = useCallback( ( status: Status ) => {
		const data: Record< string, unknown > = {
			title: draft.title,
			status,
			password: draft.who === 'password' ? draft.password : '',
			featured_media: draft.featured,
			comment_status: draft.comments,
		};
		if ( kind.excerpt ) {
			data.excerpt = draft.excerpt;
		}
		if ( draft.slug !== saved.slug ) {
			data.slug = draft.slug;
		}
		if ( kind.topics ) {
			data.categories = draft.categories;
			data.tags = draft.tags;
		}
		if ( kind.pinnable ) {
			data.sticky = draft.sticky;
		}
		if ( kind.hierarchical ) {
			data.parent = draft.parent;
			data.menu_order = draft.order;
			data.template = draft.template;
		}
		if ( status === 'future' && draft.dateGmt ) {
			data.date_gmt = draft.dateGmt;
		} else if ( status === 'publish' && post?.status === 'future' ) {
			// Was scheduled, now "Now": publish with the current time.
			data.date_gmt = new Date().toISOString().slice( 0, 19 );
		}
		if ( contentDirty && ! classic ) {
			data.content = serialize( blocks );
		}
		return data;
	}, [ draft, saved, kind, post, contentDirty, classic, blocks ] );

	const blocksRef = useRef( blocks );
	blocksRef.current = blocks;
	const draftRef = useRef( draft );
	draftRef.current = draft;

	/** Takes the server's copy, but keeps anything edited while the save was running. */
	const afterSave = ( p: Post, sentDraft: Draft, sentBlocks: Block[] ) => {
		setPost( p );
		const d = toDraft( p );
		setSaved( d );
		setDraft( ( cur ) => ( JSON.stringify( cur ) === JSON.stringify( sentDraft ) ? d : cur ) );
		if ( blocksRef.current === sentBlocks ) {
			setContentDirty( false );
		}
		if ( postId === null ) {
			setPostId( p.id );
			// Swap the address to the real post without reloading the screen.
			window.history.replaceState( null, '', href( kind.rest, p.id ) );
		}
	};

	const save = async ( status: Status, mode: 'save' | 'auto' = 'save' ) => {
		setSaving( mode );
		if ( mode === 'save' ) {
			setMessage( null );
		}
		const sentDraft = draftRef.current;
		const sentBlocks = blocksRef.current;
		try {
			const p = await apiFetch< Post >( {
				path: postId ? `/wp/v2/${ kind.rest }/${ postId }?context=edit` : `/wp/v2/${ kind.rest }?context=edit`,
				method: 'POST',
				data: payload( status ),
			} );
			afterSave( p, sentDraft, sentBlocks );
			if ( mode === 'save' ) {
				setMessage( { tone: 'ok', text: doneText( p.status, post?.status ) } );
			}
		} catch ( e ) {
			setMessage( { tone: 'error', text: errorText( e, 'Saving failed.' ) } );
		} finally {
			setSaving( false );
		}
	};

	/** Keeps work safe without touching what's live. */
	const autosave = useCallback( async () => {
		if ( ! dirty || saving ) {
			return;
		}
		if ( ! isLive( post?.status ) ) {
			// Drafts are saved as drafts, whatever the panel says.
			const status = post?.status === 'pending' ? 'pending' : 'draft';
			if ( ! draft.title && ! blocks.length ) {
				return;
			}
			await save( status, 'auto' );
			setMessage( { tone: 'info', text: 'Draft saved.' } );
			return;
		}
		if ( ! contentDirty && draft.title === saved.title && draft.excerpt === saved.excerpt ) {
			return;
		}
		setSaving( 'auto' );
		try {
			await apiFetch( {
				path: `/wp/v2/${ kind.rest }/${ postId }/autosaves`,
				method: 'POST',
				data: { title: draft.title, ...( kind.excerpt ? { excerpt: draft.excerpt } : {} ), content: classic ? post?.content.raw : serialize( blocks ) },
			} );
			setMessage( { tone: 'info', text: 'Backup saved. The live ' + kind.singular + ' hasn’t changed yet.' } );
		} catch {
			// The next autosave tries again.
		} finally {
			setSaving( false );
		}
	}, [ dirty, saving, post, draft, saved, blocks, contentDirty, classic, kind, postId ] ); // eslint-disable-line react-hooks/exhaustive-deps

	const autosaveRef = useRef( autosave );
	autosaveRef.current = autosave;
	useEffect( () => {
		const t = window.setInterval( () => autosaveRef.current(), AUTOSAVE_MS );
		return () => {
			window.clearInterval( t );
			// Leaving the screen: keep what was typed.
			autosaveRef.current();
		};
	}, [] );

	useEffect( () => {
		if ( ! dirty ) {
			return;
		}
		const warn = ( e: BeforeUnloadEvent ) => e.preventDefault();
		window.addEventListener( 'beforeunload', warn );
		return () => window.removeEventListener( 'beforeunload', warn );
	}, [ dirty ] );

	// ⌘S / Ctrl+S saves.
	useEffect( () => {
		const onKey = ( e: KeyboardEvent ) => {
			if ( ( e.metaKey || e.ctrlKey ) && e.key.toLowerCase() === 's' ) {
				e.preventDefault();
				// Saves in place: a live post stays live, anything else stays a draft.
				if ( post && ( isLive( post.status ) || post.status === 'pending' ) ) {
					save( post.status );
				} else {
					save( 'draft' );
				}
			}
		};
		window.addEventListener( 'keydown', onKey );
		return () => window.removeEventListener( 'keydown', onKey );
	} );

	const onInput = ( next: Block[] ) => {
		setBlocks( next );
		setContentDirty( true );
	};
	const onChange = ( next: Block[] ) => {
		history.current.past.push( blocks );
		history.current.future = [];
		setBlocks( next );
		setContentDirty( true );
	};
	const undo = () => {
		const prev = history.current.past.pop();
		if ( prev ) {
			history.current.future.push( blocks );
			setBlocks( prev );
			setContentDirty( true );
		}
	};
	const redo = () => {
		const next = history.current.future.pop();
		if ( next ) {
			history.current.past.push( blocks );
			setBlocks( next );
			setContentDirty( true );
		}
	};

	const convert = () => {
		setBlocks( rawHandler( { HTML: post?.content.raw ?? '' } ) );
		setClassic( false );
		setContentDirty( true );
	};

	const target = targetStatus( draft );
	const primary = primaryLabel( target, post?.status );
	const providerSettings = useMemo( () => settings ?? {}, [ settings ] );

	if ( message?.tone === 'error' && ! loaded ) {
		return <Notice tone="error">{ message.text } <a href={ href( kind.rest ) }>Back to { kind.plural }</a></Notice>;
	}

	return (
		<ShortcutProvider className="wpac-editor-wrap">
			<SlotFillProvider>
				<BlockEditorProvider value={ blocks } onInput={ onInput } onChange={ onChange } settings={ providerSettings } useSubRegistry>
					<BlockEditorKeyboardShortcuts.Register />
					<div className={ 'wpac-editor' + ( panelOpen ? ' has-panel' : '' ) }>
						<div className="wpac-editor__bar">
							<a className="wpac-iconbtn" href={ href( kind.rest ) } aria-label={ 'All ' + kind.plural }>
								<Icon name="back" />
							</a>
							<button className="wpac-iconbtn" onClick={ undo } disabled={ ! history.current.past.length } aria-label="Undo"><Icon name="undo" size={ 18 } /></button>
							<button className="wpac-iconbtn" onClick={ redo } disabled={ ! history.current.future.length } aria-label="Redo"><Icon name="redo" size={ 18 } /></button>
							<span className={ 'wpac-editor__state' + ( message ? ' is-' + message.tone : '' ) } role="status">
								{ saving === 'auto' ? 'Saving…' : message?.text ?? ( dirty ? 'Unsaved changes' : post ? 'All changes saved' : '' ) }
							</span>
							{ post && (
								<a className="wpac-btn wpac-btn--ghost wpac-editor__preview" href={ isLive( post.status ) && post.status !== 'future' ? post.link : post.link + ( post.link.includes( '?' ) ? '&' : '?' ) + 'preview=true' } target="_blank" rel="noreferrer">
									{ isLive( post.status ) && post.status !== 'future' ? 'View' : 'Preview' }
								</a>
							) }
							<button className="wpac-iconbtn" onClick={ () => setPanelOpen( ! panelOpen ) } aria-expanded={ panelOpen } aria-label="Settings panel">
								<Icon name="columns" size={ 18 } />
							</button>
							<button className="wpac-btn wpac-btn--primary" onClick={ () => save( target ) } disabled={ !! saving || ( ! dirty && post?.status === target ) }>
								{ saving === 'save' ? 'Saving…' : primary }
							</button>
						</div>

						<div className="wpac-editor__body">
							<div className="wpac-editor__main">
								<textarea
									className="wpac-editor__title"
									value={ draft.title }
									onChange={ ( e ) => setDraft( { ...draft, title: e.target.value.replace( /\n/g, ' ' ) } ) }
									placeholder="Title"
									aria-label="Title"
									rows={ 1 }
									ref={ ( el ) => {
										if ( el ) {
											el.style.height = 'auto';
											el.style.height = el.scrollHeight + 'px';
										}
									} }
								/>
								{ classic ? (
									<div className="wpac-editor__classic">
										<Notice action={ <button className="wpac-btn wpac-btn--primary" onClick={ convert }>Convert to blocks</button> }>
											This { kind.singular } was written in the classic editor. Convert it to blocks to edit it here, or <a href={ wpAdminUrl( 'post.php?post=' + postId + '&action=edit' ) }>edit it in WP Admin</a>. Its stored text only changes once you convert it and save.
										</Notice>
										<div className="wpac-editor__classic-preview" dangerouslySetInnerHTML={ { __html: post?.content.rendered ?? '' } } />
									</div>
								) : settings && loaded ? (
									<div className="wpac-editor__paper">
										<BlockCanvas height="100%" styles={ settings.styles }>
											{ /* As core's post editor does: the theme's content width and side padding. */ }
											<BlockList className="is-layout-constrained has-global-padding wpac-canvas" layout={ { type: 'constrained' } } />
										</BlockCanvas>
									</div>
								) : (
									<p className="wpac-loading">Loading the editor…</p>
								) }
							</div>

							{ panelOpen && (
								<aside className="wpac-editor__panel" aria-label="Settings">
									<div className="wpac-tabs wpac-tabs--panel" role="tablist">
										<button role="tab" aria-selected={ tab === 'post' } className={ 'wpac-tab' + ( tab === 'post' ? ' is-on' : '' ) } onClick={ () => setTab( 'post' ) }>
											{ kind.singular.charAt( 0 ).toUpperCase() + kind.singular.slice( 1 ) }
										</button>
										<button role="tab" aria-selected={ tab === 'block' } className={ 'wpac-tab' + ( tab === 'block' ? ' is-on' : '' ) } onClick={ () => setTab( 'block' ) }>Block</button>
									</div>
									{ tab === 'post' ? (
										<SidePanel kind={ kind } draft={ draft } setDraft={ setDraft } post={ post } onTrash={ postId ? async () => {
											await apiFetch( { path: `/wp/v2/${ kind.rest }/${ postId }`, method: 'DELETE' } );
											setContentDirty( false );
											setSaved( draft );
											window.location.hash = href( kind.rest );
										} : undefined } />
									) : (
										<div className="wpac-editor__inspector"><BlockInspector /></div>
									) }
								</aside>
							) }
						</div>
					</div>
					<Popover.Slot />
				</BlockEditorProvider>
			</SlotFillProvider>
		</ShortcutProvider>
	);
}

function primaryLabel( target: Status, current: Status | undefined ): string {
	if ( target === 'draft' ) {
		return isLive( current ) ? 'Unpublish' : 'Save draft';
	}
	if ( target === 'pending' ) {
		return 'Send for review';
	}
	if ( target === 'future' ) {
		return current === 'future' ? 'Update' : 'Schedule';
	}
	return current === target || ( isLive( current ) && current !== 'future' ) ? 'Update' : 'Publish';
}

function doneText( now: Status, before: Status | undefined ): string {
	if ( now === before ) {
		return 'Saved.';
	}
	switch ( now ) {
		case 'publish':
			return 'Published.';
		case 'future':
			return 'Scheduled.';
		case 'private':
			return 'Published privately.';
		case 'pending':
			return 'Sent for review.';
		default:
			return isLive( before ) ? 'Unpublished. It’s a draft now.' : 'Draft saved.';
	}
}
