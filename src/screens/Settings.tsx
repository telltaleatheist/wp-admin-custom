import { useEffect, useMemo, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import type { ReactNode } from 'react';
import { wpAdminUrl } from '../config';
import { setSiteState, useSiteState } from '../site-state';
import { Icon } from '../components/Icon';
import { Card, Choices, Field, Notice, Select, TextInput, Toggle } from '../ui/forms';

interface Values {
	title: string;
	tagline: string;
	siteAddress: string;
	adminEmail: string;
	timezone: string;
	dateFormat: string;
	timeFormat: string;
	startOfWeek: number;
	homepage: 'posts' | 'page';
	homepagePage: number;
	postsPage: number;
	postsPerPage: number;
	defaultCategory: number;
	searchVisible: boolean;
	hiddenOnPurpose: boolean;
	permalinks: string;
	comments: 'off' | 'approve' | 'open';
	commentsNeedName: boolean;
	commentsLoggedIn: boolean;
	commentsThreaded: boolean;
	commentsCloseDays: number;
}

interface Choices {
	pages: Array< { id: number; title: string } >;
	categories: Array< { id: number; name: string } >;
	timezones: string[];
	permalinkExamples: Record< string, string >;
	dateFormats: Array< { format: string; example: string } >;
	timeFormats: Array< { format: string; example: string } >;
}

interface Payload {
	values: Values;
	choices: Choices;
}

type Set = < K extends keyof Values >( key: K, value: Values[ K ] ) => void;

interface SectionProps {
	v: Values;
	set: Set;
	c: Choices;
	addPage: ( p: { id: number; title: string } ) => void;
}

/** Each part of the page, with the words ⌘K and the filter box match on. */
const parts: Array< { id: string; title: string; words: string; render: ( p: SectionProps ) => ReactNode } > = [
	{ id: 'privacy', title: 'Search engines', words: 'privacy search engines google visible discourage index seo', render: ( p ) => <SearchEngines { ...p } /> },
	{ id: 'identity', title: 'Site identity', words: 'title name tagline description address url email admin', render: ( p ) => <Identity { ...p } /> },
	{ id: 'homepage', title: 'Homepage', words: 'homepage front page static posts page blog reading posts per page', render: ( p ) => <Homepage { ...p } /> },
	{ id: 'links', title: 'Post addresses', words: 'permalinks links urls slugs addresses structure', render: ( p ) => <Links { ...p } /> },
	{ id: 'comments', title: 'Comments', words: 'comments discussion moderation approve spam threaded close', render: ( p ) => <Comments { ...p } /> },
	{ id: 'writing', title: 'Writing', words: 'writing default category', render: ( p ) => <Writing { ...p } /> },
	{ id: 'datetime', title: 'Date and time', words: 'date time timezone format week starts', render: ( p ) => <DateTime { ...p } /> },
];

export function Settings() {
	const [ data, setData ] = useState< Payload | null >( null );
	const [ draft, setDraft ] = useState< Values | null >( null );
	const [ query, setQuery ] = useState( '' );
	const [ saving, setSaving ] = useState( false );
	const [ message, setMessage ] = useState< { tone: 'ok' | 'error'; text: string } | null >( null );

	useEffect( () => {
		apiFetch< Payload >( { path: '/wpac/v1/settings' } )
			.then( ( d ) => {
				setData( d );
				setDraft( d.values );
			} )
			.catch( ( e ) => setMessage( { tone: 'error', text: e.message ?? 'The settings could not be loaded.' } ) );
	}, [] );

	const changed = useMemo( () => {
		if ( ! data || ! draft ) {
			return {} as Partial< Values >;
		}
		const out: Partial< Values > = {};
		( Object.keys( draft ) as Array< keyof Values > ).forEach( ( k ) => {
			if ( draft[ k ] !== data.values[ k ] ) {
				( out as Record< string, unknown > )[ k ] = draft[ k ];
			}
		} );
		return out;
	}, [ data, draft ] );
	const changeCount = Object.keys( changed ).length;

	// The warning strip can turn search visibility back on from outside this screen.
	const { searchHidden } = useSiteState();
	useEffect( () => {
		if ( ! data ) {
			return;
		}
		apiFetch< Payload >( { path: '/wpac/v1/settings' } ).then( ( d ) => {
			const fresh = { searchVisible: d.values.searchVisible, hiddenOnPurpose: d.values.hiddenOnPurpose };
			setData( { ...data, values: { ...data.values, ...fresh } } );
			setDraft( ( x ) => ( x ? { ...x, ...fresh } : x ) );
		} );
	}, [ searchHidden ] ); // eslint-disable-line react-hooks/exhaustive-deps

	// Warn before leaving with unsaved changes.
	useEffect( () => {
		if ( ! changeCount ) {
			return;
		}
		const warn = ( e: BeforeUnloadEvent ) => e.preventDefault();
		window.addEventListener( 'beforeunload', warn );
		return () => window.removeEventListener( 'beforeunload', warn );
	}, [ changeCount ] );

	if ( ! data || ! draft ) {
		return message ? <Notice tone="error">{ message.text }</Notice> : <p className="wpac-loading">Loading settings…</p>;
	}

	const set: Set = ( key, value ) => {
		setMessage( null );
		setDraft( { ...draft, [ key ]: value } );
	};

	const addPage = ( p: { id: number; title: string } ) => {
		setData( { ...data, choices: { ...data.choices, pages: [ ...data.choices.pages, p ] } } );
	};

	const save = async () => {
		setSaving( true );
		setMessage( null );
		try {
			const d = await apiFetch< Payload >( { path: '/wpac/v1/settings', method: 'POST', data: changed } );
			setData( d );
			setDraft( d.values );
			setSiteState( { searchHidden: ! d.values.searchVisible && ! d.values.hiddenOnPurpose } );
			setMessage( { tone: 'ok', text: 'Saved.' } );
		} catch ( e ) {
			setMessage( { tone: 'error', text: ( e as { message?: string } ).message ?? 'Saving failed.' } );
		} finally {
			setSaving( false );
		}
	};

	const q = query.trim().toLowerCase();
	const shown = parts.filter( ( p ) => ! q || ( p.title + ' ' + p.words ).toLowerCase().includes( q ) );
	const props: SectionProps = { v: draft, set, c: data.choices, addPage };

	return (
		<div className="wpac-settings">
			<div className="wpac-settings__find">
				<Icon name="search" />
				<input
					type="search"
					value={ query }
					onChange={ ( e ) => setQuery( e.target.value ) }
					placeholder="Find a setting: homepage, permalinks, timezone…"
					aria-label="Find a setting"
				/>
			</div>

			<nav className="wpac-settings__jump" aria-label="Settings sections">
				{ shown.map( ( p ) => (
					<a key={ p.id } href={ '#settings-' + p.id } onClick={ ( e ) => {
						e.preventDefault();
						document.getElementById( 'settings-' + p.id )?.scrollIntoView( { behavior: 'smooth', block: 'start' } );
					} }>{ p.title }</a>
				) ) }
			</nav>

			{ shown.map( ( p ) => (
				<Card key={ p.id } id={ 'settings-' + p.id } title={ p.title }>
					{ p.render( props ) }
				</Card>
			) ) }

			{ ! shown.length && (
				<Notice>
					No setting matches “{ query }”. Rarer settings are in <a href={ wpAdminUrl( 'options-general.php' ) }>WP Admin’s settings</a>.
				</Notice>
			) }

			<div className={ 'wpac-savebar' + ( changeCount || message ? ' is-shown' : '' ) } role="region" aria-label="Save changes">
				{ message ? (
					<span className={ 'wpac-savebar__msg is-' + message.tone }>{ message.text }</span>
				) : (
					<span className="wpac-savebar__msg">{ changeCount } unsaved { changeCount === 1 ? 'change' : 'changes' }</span>
				) }
				{ changeCount > 0 && (
					<>
						<button className="wpac-btn wpac-btn--ghost" onClick={ () => setDraft( data.values ) } disabled={ saving }>Discard</button>
						<button className="wpac-btn wpac-btn--primary" onClick={ save } disabled={ saving }>{ saving ? 'Saving…' : 'Save changes' }</button>
					</>
				) }
			</div>
		</div>
	);
}

function SearchEngines( { v, set }: SectionProps ) {
	let help = 'Google and other search engines may list this site.';
	if ( ! v.searchVisible ) {
		help = v.hiddenOnPurpose
			? 'Search engines are asked not to list this site. You said that’s on purpose, so no warning shows.'
			: 'Search engines are asked not to list this site. A warning shows on every screen while this is off.';
	}
	return (
		<div className="wpac-stack">
			<Toggle label="Visible to search engines" checked={ v.searchVisible } onChange={ ( on ) => set( 'searchVisible', on ) } help={ help } />
			{ ! v.searchVisible && (
				<Toggle
					label="This site is private on purpose"
					checked={ v.hiddenOnPurpose }
					onChange={ ( on ) => set( 'hiddenOnPurpose', on ) }
					help="For an intranet, a tool or a site still being built. Hides the warning."
				/>
			) }
		</div>
	);
}

function Identity( { v, set }: SectionProps ) {
	return (
		<div className="wpac-grid2">
			<Field label="Site title">{ ( id ) => <TextInput id={ id } value={ v.title } onChange={ ( x ) => set( 'title', x ) } /> }</Field>
			<Field label="Tagline" help="A short line about the site. Some themes show it under the title.">
				{ ( id ) => <TextInput id={ id } value={ v.tagline } onChange={ ( x ) => set( 'tagline', x ) } placeholder="Optional" /> }
			</Field>
			<Field label="Site address" help={ <>Changing it can take the site offline, so it stays in <a href={ wpAdminUrl( 'options-general.php' ) }>WP Admin</a>.</> }>
				{ ( id ) => <TextInput id={ id } value={ v.siteAddress } readOnly /> }
			</Field>
			<Field label="Admin email" help={ <>WordPress confirms a new address by email first, so it’s changed in <a href={ wpAdminUrl( 'options-general.php' ) }>WP Admin</a>.</> }>
				{ ( id ) => <TextInput id={ id } value={ v.adminEmail } readOnly /> }
			</Field>
		</div>
	);
}

function Homepage( { v, set, c, addPage }: SectionProps ) {
	const [ newTitle, setNewTitle ] = useState( '' );
	const [ creating, setCreating ] = useState( false );
	const [ error, setError ] = useState( '' );
	const pageOptions = c.pages.map( ( p ) => ( { value: p.id, label: p.title } ) );

	const create = async () => {
		if ( ! newTitle.trim() ) {
			return;
		}
		setCreating( true );
		setError( '' );
		try {
			const page = await apiFetch< { id: number; title: { raw?: string; rendered: string } } >( {
				path: '/wp/v2/pages',
				method: 'POST',
				data: { title: newTitle.trim(), status: 'publish' },
			} );
			addPage( { id: page.id, title: newTitle.trim() } );
			set( 'homepagePage', page.id );
			setNewTitle( '' );
		} catch ( e ) {
			setError( ( e as { message?: string } ).message ?? 'The page could not be created.' );
		} finally {
			setCreating( false );
		}
	};

	return (
		<>
			<p className="wpac-card__lead">What should people see when they open your site?</p>
			<Choices
				name="Homepage"
				value={ v.homepage }
				onChange={ ( x ) => set( 'homepage', x ) }
				columns={ 2 }
				choices={ [
					{
						value: 'posts',
						label: 'Your latest posts',
						detail: 'A list of posts, newest first.',
						preview: <span className="wpac-mini wpac-mini--list"><i /><i /><i /></span>,
					},
					{
						value: 'page',
						label: 'A page you choose',
						detail: 'Good for a welcome or download page.',
						preview: <span className="wpac-mini wpac-mini--page"><Icon name="pages" /></span>,
					},
				] }
			/>

			{ v.homepage === 'page' && (
				<div className="wpac-grid2 wpac-mt">
					{ pageOptions.length > 0 ? (
						<Field label="Homepage">
							{ ( id ) => (
								<Select id={ id } value={ v.homepagePage } onChange={ ( x ) => set( 'homepagePage', x ) } options={ [ { value: 0, label: 'Pick a page…' }, ...pageOptions ] } />
							) }
						</Field>
					) : (
						<Notice>You don’t have any published pages yet. Create one here.</Notice>
					) }
					<Field label="Or create a new page for it" help={ error || 'It is published right away, empty. Fill it in under Pages.' }>
						{ ( id ) => (
							<div className="wpac-inline">
								<TextInput id={ id } value={ newTitle } onChange={ setNewTitle } placeholder="Page title, e.g. Welcome" />
								<button className="wpac-btn wpac-btn--ghost" onClick={ create } disabled={ creating || ! newTitle.trim() }>
									{ creating ? 'Creating…' : 'Create' }
								</button>
							</div>
						) }
					</Field>
					<Field label="Where should your posts list go?" help="Optional. Pick an empty page, such as Blog, and your posts are listed there.">
						{ ( id ) => (
							<Select id={ id } value={ v.postsPage } onChange={ ( x ) => set( 'postsPage', x ) } options={ [ { value: 0, label: 'Nowhere (no posts list)' }, ...pageOptions.filter( ( p ) => p.value !== v.homepagePage ) ] } />
						) }
					</Field>
				</div>
			) }

			<div className="wpac-grid2 wpac-mt">
				<Field label="Posts per page" help="How many posts a list shows before “Older posts”.">
					{ ( id ) => <TextInput id={ id } type="number" value={ v.postsPerPage } onChange={ ( x ) => set( 'postsPerPage', Math.max( 1, Math.min( 100, Number( x ) || 1 ) ) ) } /> }
				</Field>
			</div>
		</>
	);
}

const permalinkLabels: Record< string, { label: string; detail?: string } > = {
	'/%postname%/': { label: 'Just the title', detail: 'Short and readable. Best for most sites.' },
	'/%year%/%monthnum%/%postname%/': { label: 'Date and title', detail: 'Good for news, where the date matters.' },
	'/%year%/%monthnum%/%day%/%postname%/': { label: 'Full date and title', detail: 'WordPress’s usual default. Long, but clear.' },
	'/%category%/%postname%/': { label: 'Topic and title', detail: 'Uses the post’s first category.' },
	'': { label: 'Post number', detail: 'WordPress’s old default. Hard to read and share.' },
};

function Links( { v, set, c }: SectionProps ) {
	const known = Object.keys( permalinkLabels );
	const isCustom = ! known.includes( v.permalinks );
	const [ advanced, setAdvanced ] = useState( isCustom );
	const choice = isCustom ? 'custom' : v.permalinks;

	return (
		<>
			<p className="wpac-card__lead">How should the address of a post look?</p>
			<Choices
				name="Post addresses"
				value={ choice }
				onChange={ ( x ) => {
					if ( x === 'custom' ) {
						setAdvanced( true );
						return;
					}
					set( 'permalinks', x );
				} }
				choices={ [
					...known.map( ( k ) => ( {
						value: k,
						label: permalinkLabels[ k ].label,
						detail: <><code>{ c.permalinkExamples[ k ] }</code><br />{ permalinkLabels[ k ].detail }</>,
					} ) ),
					...( advanced ? [ { value: 'custom', label: 'Your own pattern', detail: 'Built from tags like %postname%, %year% and %category%.' } ] : [] ),
				] }
			/>
			{ advanced ? (
				<div className="wpac-mt">
					<Field label="Pattern" help="Tags: %year% %monthnum% %day% %postname% %post_id% %category% %author%">
						{ ( id ) => <TextInput id={ id } value={ v.permalinks } onChange={ ( x ) => set( 'permalinks', x ) } placeholder="/%category%/%postname%/" /> }
					</Field>
				</div>
			) : (
				<button className="wpac-linkbtn wpac-mt" onClick={ () => setAdvanced( true ) }>Advanced: write your own pattern</button>
			) }
			<p className="wpac-field__help wpac-mt">Changing this changes every post’s address. Links to the old addresses on other sites may stop working.</p>
		</>
	);
}

function Comments( { v, set }: SectionProps ) {
	const [ advanced, setAdvanced ] = useState( false );
	return (
		<>
			<p className="wpac-card__lead">Who can comment on new posts?</p>
			<Choices
				name="Comments"
				value={ v.comments }
				onChange={ ( x ) => set( 'comments', x ) }
				columns={ 3 }
				choices={ [
					{ value: 'off', label: 'Off', detail: 'No comments on new posts.' },
					{ value: 'approve', label: 'Approve first', detail: 'Anyone can comment. You approve each one before it shows.' },
					{ value: 'open', label: 'Open', detail: 'Comments show right away once someone has had one approved. Spam is still held.' },
				] }
			/>
			<p className="wpac-field__help wpac-mt">This sets the default for new posts. Each post can still turn comments on or off.</p>
			{ v.comments !== 'off' && (
				advanced ? (
					<div className="wpac-stack wpac-mt">
						<Toggle label="Ask for a name and email" checked={ v.commentsNeedName } onChange={ ( x ) => set( 'commentsNeedName', x ) } />
						<Toggle label="Only logged-in people can comment" checked={ v.commentsLoggedIn } onChange={ ( x ) => set( 'commentsLoggedIn', x ) } />
						<Toggle label="Let people reply to a comment" checked={ v.commentsThreaded } onChange={ ( x ) => set( 'commentsThreaded', x ) } />
						<Field label="Close comments on posts older than" help="In days. 0 keeps them open forever.">
							{ ( id ) => <TextInput id={ id } type="number" value={ v.commentsCloseDays } onChange={ ( x ) => set( 'commentsCloseDays', Math.max( 0, Number( x ) || 0 ) ) } /> }
						</Field>
						<p className="wpac-field__help">Blocklists, link limits and avatars are in <a href={ wpAdminUrl( 'options-discussion.php' ) }>WP Admin’s discussion settings</a>.</p>
					</div>
				) : (
					<button className="wpac-linkbtn wpac-mt" onClick={ () => setAdvanced( true ) }>Advanced: names, replies, closing old posts…</button>
				)
			) }
		</>
	);
}

function Writing( { v, set, c }: SectionProps ) {
	return (
		<div className="wpac-grid2">
			<Field label="Default category" help="Used when a post is saved without one.">
				{ ( id ) => <Select id={ id } value={ v.defaultCategory } onChange={ ( x ) => set( 'defaultCategory', x ) } options={ c.categories.map( ( t ) => ( { value: t.id, label: t.name } ) ) } /> }
			</Field>
		</div>
	);
}

const days = [ 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday' ];

function DateTime( { v, set, c }: SectionProps ) {
	const dateOptions = c.dateFormats.map( ( f ) => ( { value: f.format, label: f.example } ) );
	if ( ! dateOptions.some( ( o ) => o.value === v.dateFormat ) ) {
		dateOptions.push( { value: v.dateFormat, label: v.dateFormat + ' (custom)' } );
	}
	const timeOptions = c.timeFormats.map( ( f ) => ( { value: f.format, label: f.example } ) );
	if ( ! timeOptions.some( ( o ) => o.value === v.timeFormat ) ) {
		timeOptions.push( { value: v.timeFormat, label: v.timeFormat + ' (custom)' } );
	}
	const zones = c.timezones.includes( v.timezone ) ? c.timezones : [ v.timezone, ...c.timezones ];

	return (
		<div className="wpac-grid2">
			<Field label="Timezone" help="Pick the city closest to you.">
				{ ( id ) => <Select id={ id } value={ v.timezone } onChange={ ( x ) => set( 'timezone', x ) } options={ zones.map( ( z ) => ( { value: z, label: z.replace( /_/g, ' ' ) } ) ) } /> }
			</Field>
			<Field label="Week starts on">
				{ ( id ) => <Select id={ id } value={ v.startOfWeek } onChange={ ( x ) => set( 'startOfWeek', x ) } options={ days.map( ( d, i ) => ( { value: i, label: d } ) ) } /> }
			</Field>
			<Field label="Dates look like">
				{ ( id ) => <Select id={ id } value={ v.dateFormat } onChange={ ( x ) => set( 'dateFormat', x ) } options={ dateOptions } /> }
			</Field>
			<Field label="Times look like">
				{ ( id ) => <Select id={ id } value={ v.timeFormat } onChange={ ( x ) => set( 'timeFormat', x ) } options={ timeOptions } /> }
			</Field>
		</div>
	);
}
