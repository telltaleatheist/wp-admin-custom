import { useEffect, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { config, wpAdminUrl } from '../config';
import { createItems } from '../sections';
import { href } from '../router';
import { Icon } from '../components/Icon';
import { Notice } from '../ui/forms';
import { errorText } from '../content/types';

interface Item {
	id: number;
	type: 'posts' | 'pages';
	title: string;
	date: string;
	modified: string;
	link: string;
}

interface Attention {
	id: string;
	tone: 'danger' | 'accent' | 'link' | 'ok';
	count: number;
	title: string;
	text?: string;
	route?: string;
	wpAdmin?: string;
	items?: Item[];
}

interface HomeData {
	attention: Attention[];
	drafts: Item[];
	recent: Item[];
	upcoming: Item[];
	totals: { posts: number; pages: number; comments: number };
}

/** Routes that have a real WPA screen; anything else opens in WP Admin. */
const built = new Set( [ 'posts', 'pages', 'settings', 'comments', 'media' ] );

function greeting(): string {
	const h = new Date().getHours();
	if ( h < 5 ) {
		return 'Working late';
	}
	if ( h < 12 ) {
		return 'Good morning';
	}
	if ( h < 18 ) {
		return 'Good afternoon';
	}
	return 'Good evening';
}

const day = new Intl.DateTimeFormat( undefined, { weekday: 'long', month: 'long', day: 'numeric' } );
const short = new Intl.DateTimeFormat( undefined, { month: 'short', day: 'numeric' } );
const at = new Intl.DateTimeFormat( undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } );

export function Home() {
	const [ data, setData ] = useState< HomeData | null >( null );
	const [ error, setError ] = useState( '' );
	const [ reload, setReload ] = useState( 0 );

	useEffect( () => {
		apiFetch< HomeData >( { path: '/wpac/v1/home' } ).then( setData ).catch( ( e ) => setError( errorText( e ) ) );
	}, [ reload ] );

	const firstName = config.user.name.split( ' ' )[ 0 ];
	const create = createItems.filter( ( i ) => i.show );

	return (
		<div className="wpac-home">
			<header className="wpac-home__hello">
				<div>
					<p className="wpac-home__day">{ day.format( new Date() ) }</p>
					<h2 className="wpac-home__greet">{ greeting() }, { firstName }.</h2>
				</div>
				<div className="wpac-home__quick">
					{ create.map( ( c ) => (
						<a key={ c.label } className="wpac-quick" href={ c.route ? href( c.route ) : wpAdminUrl( c.wpAdmin ) }>
							<Icon name={ c.icon } />
							<span>New { c.label.toLowerCase() }</span>
						</a>
					) ) }
				</div>
			</header>

			{ error && <Notice tone="error">{ error }</Notice> }
			{ ! data && ! error && <p className="wpac-loading">Looking at your site…</p> }

			{ data && (
				<>
					<section className="wpac-home__needs" aria-labelledby="wpac-needs">
						<h3 id="wpac-needs" className="wpac-home__label">Needs you</h3>
						{ data.attention.length === 0 ? (
							<div className="wpac-clear">
								<span className="wpac-clear__mark"><Icon name="check" size={ 22 } /></span>
								<div>
									<strong>All clear.</strong>
									<span> Nothing is waiting on you right now.</span>
								</div>
							</div>
						) : (
							<div className="wpac-needs">
								{ data.attention.map( ( a ) => <NeedCard key={ a.id } a={ a } onChange={ () => setReload( ( r ) => r + 1 ) } /> ) }
							</div>
						) }
					</section>

					<div className="wpac-home__cols">
						<List title="Your drafts" empty="No drafts. Everything you started is out." items={ data.drafts } meta={ ( i ) => 'Edited ' + short.format( new Date( i.modified ) ) } more={ { label: 'All drafts', href: href( 'posts', 'status', 'draft' ) } } />
						<List title="Coming up" empty="Nothing scheduled." items={ data.upcoming } meta={ ( i ) => at.format( new Date( i.date ) ) } />
						<List title="Recently published" empty="Nothing published yet." items={ data.recent } meta={ ( i ) => short.format( new Date( i.date ) ) } view more={ { label: 'All posts', href: href( 'posts' ) } } />
					</div>

					<p className="wpac-home__totals">
						<a href={ href( 'posts' ) }><b>{ data.totals.posts }</b> published { data.totals.posts === 1 ? 'post' : 'posts' }</a>
						<a href={ href( 'pages' ) }><b>{ data.totals.pages }</b> { data.totals.pages === 1 ? 'page' : 'pages' }</a>
						<a href={ href( 'comments', 'status', 'approve' ) }><b>{ data.totals.comments }</b> { data.totals.comments === 1 ? 'comment' : 'comments' }</a>
					</p>
				</>
			) }
		</div>
	);
}

function NeedCard( { a, onChange }: { a: Attention; onChange: () => void } ) {
	const [ busy, setBusy ] = useState< number | null >( null );
	const [ error, setError ] = useState( '' );
	const target = a.route && built.has( a.route.split( '/' )[ 0 ] ) ? href( a.route ) : a.wpAdmin ? wpAdminUrl( a.wpAdmin ) : undefined;

	const publishNow = async ( i: Item ) => {
		setBusy( i.id );
		setError( '' );
		try {
			await apiFetch( { path: `/wp/v2/${ i.type }/${ i.id }`, method: 'POST', data: { status: 'publish', date_gmt: new Date().toISOString().slice( 0, 19 ) } } );
			onChange();
		} catch ( e ) {
			setError( errorText( e ) );
		} finally {
			setBusy( null );
		}
	};

	const body = (
		<>
			<span className="wpac-need__count">{ a.count }</span>
			<span className="wpac-need__text">
				<strong>{ a.title }</strong>
				{ a.text && <span>{ a.text }</span> }
			</span>
			{ target && <Icon name="arrow" size={ 18 } /> }
		</>
	);

	return (
		<div className={ 'wpac-need wpac-need--' + a.tone }>
			{ target && ! a.items ? <a className="wpac-need__head" href={ target }>{ body }</a> : <div className="wpac-need__head">{ body }</div> }
			{ a.items && (
				<ul className="wpac-need__items">
					{ a.items.map( ( i ) => (
						<li key={ i.id }>
							<a href={ href( i.type, i.id ) }>{ i.title || '(no title)' }</a>
							<button className="wpac-btn wpac-btn--primary wpac-btn--s" onClick={ () => publishNow( i ) } disabled={ busy !== null }>
								{ busy === i.id ? 'Publishing…' : 'Publish now' }
							</button>
						</li>
					) ) }
				</ul>
			) }
			{ error && <p className="wpac-field__help is-error">{ error }</p> }
		</div>
	);
}

function List( { title, empty, items, meta, view, more }: {
	title: string;
	empty: string;
	items: Item[];
	meta: ( i: Item ) => string;
	view?: boolean;
	more?: { label: string; href: string };
} ) {
	return (
		<section className="wpac-card wpac-homelist">
			<header className="wpac-card__head wpac-homelist__head">
				<h3 className="wpac-card__title">{ title }</h3>
				{ more && items.length > 0 && <a className="wpac-homelist__more" href={ more.href }>{ more.label }</a> }
			</header>
			{ items.length === 0 ? (
				<p className="wpac-homelist__empty">{ empty }</p>
			) : (
				<ul className="wpac-homelist__items">
					{ items.map( ( i ) => (
						<li key={ i.id }>
							<a className="wpac-homelist__title" href={ href( i.type, i.id ) }>{ i.title || '(no title)' }</a>
							<span className="wpac-homelist__meta">
								{ i.type === 'pages' && <span className="wpac-pill">Page</span> }
								{ meta( i ) }
								{ view && <a href={ i.link } target="_blank" rel="noreferrer" aria-label={ 'View ' + i.title }><Icon name="external" size={ 14 } /></a> }
							</span>
						</li>
					) ) }
				</ul>
			) }
		</section>
	);
}
