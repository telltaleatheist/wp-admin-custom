import apiFetch from '@wordpress/api-fetch';
import { config } from '../config';

/** One kind of content WPA edits: posts now, pages next (WPA-5). */
export interface Kind {
	/** Route and REST base, e.g. "posts". */
	rest: string;
	/** WordPress post type, e.g. "post". */
	type: string;
	singular: string;
	plural: string;
	topics: boolean;
	pinnable: boolean;
	/** Has a summary (excerpt) field. */
	excerpt: boolean;
	/** Pages: a parent, an order and a tree in the list. */
	hierarchical: boolean;
	canPublish: boolean;
}

export const postKind: Kind = {
	rest: 'posts',
	type: 'post',
	singular: 'post',
	plural: 'posts',
	topics: true,
	pinnable: true,
	excerpt: true,
	hierarchical: false,
	canPublish: config.can.publishPosts,
};

export const pageKind: Kind = {
	rest: 'pages',
	type: 'page',
	singular: 'page',
	plural: 'pages',
	topics: false,
	pinnable: false,
	excerpt: false,
	hierarchical: true,
	canPublish: config.can.publishPages,
};

export type Status = 'publish' | 'future' | 'draft' | 'pending' | 'private' | 'trash' | 'auto-draft';

export interface Term {
	id: number;
	name: string;
	taxonomy?: string;
}

/** A post as the REST API returns it with context=edit. */
export interface Post {
	id: number;
	date: string;
	date_gmt: string | null;
	modified: string;
	slug: string;
	generated_slug?: string;
	permalink_template?: string;
	status: Status;
	link: string;
	password: string;
	title: { raw: string; rendered: string };
	content: { raw: string; rendered: string; block_version?: number };
	excerpt?: { raw: string; rendered: string };
	author: number;
	featured_media: number;
	comment_status: 'open' | 'closed';
	sticky?: boolean;
	parent?: number;
	menu_order?: number;
	template?: string;
	categories?: number[];
	tags?: number[];
	_embedded?: {
		author?: Array< { id: number; name: string } >;
		'wp:term'?: Term[][];
		replies?: unknown[][];
	};
}

export interface Summary {
	counts: Record< 'all' | 'publish' | 'future' | 'draft' | 'pending' | 'private' | 'trash', number >;
	authors: Array< { id: number; name: string } >;
	templates: Array< { slug: string; name: string } >;
}

export interface ListResult< T > {
	items: T[];
	total: number;
	pages: number;
}

/** A REST list with its totals, which core sends as headers. */
export async function fetchList< T >( path: string ): Promise< ListResult< T > > {
	const res = ( await apiFetch( { path, parse: false } ) ) as Response;
	return {
		items: ( await res.json() ) as T[],
		total: Number( res.headers.get( 'X-WP-Total' ) ?? 0 ),
		pages: Number( res.headers.get( 'X-WP-TotalPages' ) ?? 0 ),
	};
}

export function errorText( e: unknown, fallback = 'Something went wrong.' ): string {
	const m = ( e as { message?: string } )?.message;
	return m ? m.replace( /<[^>]+>/g, '' ) : fallback;
}

/** Plain text from a rendered title. */
export function plain( html: string ): string {
	const d = document.createElement( 'div' );
	d.innerHTML = html;
	return d.textContent ?? '';
}

const fmt = new Intl.DateTimeFormat( undefined, { dateStyle: 'medium', timeStyle: 'short' } );
const fmtDay = new Intl.DateTimeFormat( undefined, { dateStyle: 'medium' } );

/** Site-local dates come without a zone; read them as local wall time. */
export function parseLocal( s: string ): Date {
	return new Date( s.replace( ' ', 'T' ) );
}

export function when( p: Post ): string {
	switch ( p.status ) {
		case 'future':
			return 'Scheduled for ' + fmt.format( parseLocal( p.date ) );
		case 'draft':
		case 'pending':
		case 'auto-draft':
			return 'Edited ' + relative( parseLocal( p.modified ) );
		default:
			return fmtDay.format( parseLocal( p.date ) );
	}
}

function relative( d: Date ): string {
	const mins = Math.round( ( Date.now() - d.getTime() ) / 60000 );
	if ( mins < 1 ) {
		return 'just now';
	}
	if ( mins < 60 ) {
		return mins + ' min ago';
	}
	const hrs = Math.round( mins / 60 );
	if ( hrs < 24 ) {
		return hrs + ( hrs === 1 ? ' hour ago' : ' hours ago' );
	}
	const days = Math.round( hrs / 24 );
	if ( days < 30 ) {
		return days + ( days === 1 ? ' day ago' : ' days ago' );
	}
	return fmtDay.format( d );
}

export const statusLabel: Record< Status, string > = {
	publish: 'Published',
	future: 'Scheduled',
	draft: 'Draft',
	pending: 'Waiting for review',
	private: 'Private',
	trash: 'In the trash',
	'auto-draft': 'New',
};
