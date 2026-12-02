import { config } from '../config';

export interface Media {
	id: number;
	date: string;
	slug: string;
	link: string;
	source_url: string;
	mime_type: string;
	media_type: 'image' | 'file';
	title: { raw?: string; rendered: string };
	alt_text: string;
	caption: { raw?: string; rendered: string };
	description: { raw?: string; rendered: string };
	post: number | null;
	media_details?: {
		width?: number;
		height?: number;
		filesize?: number;
		file?: string;
		sizes?: Record< string, { source_url: string; width: number; height: number } >;
	};
}

export const mediaFields = 'id,date,slug,link,source_url,mime_type,media_type,title,alt_text,caption,description,post,media_details';

export function thumb( m: Media, size: 'thumbnail' | 'medium' = 'medium' ): string | null {
	if ( ! m.mime_type.startsWith( 'image/' ) ) {
		return null;
	}
	return m.media_details?.sizes?.[ size ]?.source_url ?? m.media_details?.sizes?.thumbnail?.source_url ?? m.source_url;
}

export function extension( m: Media ): string {
	const file = m.media_details?.file ?? m.source_url;
	return ( file.split( '.' ).pop() ?? '' ).toUpperCase().slice( 0, 4 );
}

export function bytes( n?: number ): string {
	if ( ! n ) {
		return '';
	}
	const units = [ 'B', 'KB', 'MB', 'GB' ];
	let i = 0;
	while ( n >= 1024 && i < units.length - 1 ) {
		n /= 1024;
		i++;
	}
	return ( i ? n.toFixed( 1 ) : n ) + ' ' + units[ i ];
}

/** A REST URL that works with pretty permalinks and with "?rest_route=". */
function restUrl( path: string, query: string ): string {
	const url = config.restRoot + path;
	return url + ( url.includes( '?' ) ? '&' : '?' ) + query;
}

/** Uploads one file with progress (fetch can't report upload progress). */
export function uploadFile( file: File, onProgress: ( fraction: number ) => void ): Promise< Media > {
	return new Promise( ( resolve, reject ) => {
		const xhr = new XMLHttpRequest();
		xhr.open( 'POST', restUrl( 'wp/v2/media', 'context=edit&_fields=' + mediaFields ) );
		xhr.setRequestHeader( 'X-WP-Nonce', config.nonce );
		xhr.upload.onprogress = ( e ) => e.lengthComputable && onProgress( e.loaded / e.total );
		xhr.onload = () => {
			let body: unknown = null;
			try {
				body = JSON.parse( xhr.responseText );
			} catch {
				// Not JSON: the server failed before WordPress answered.
			}
			if ( xhr.status >= 200 && xhr.status < 300 ) {
				resolve( body as Media );
			} else {
				reject( new Error( ( body as { message?: string } )?.message ?? 'The upload failed (' + xhr.status + ').' ) );
			}
		};
		xhr.onerror = () => reject( new Error( 'The upload failed. Check the connection.' ) );
		const form = new FormData();
		form.append( 'file', file, file.name );
		xhr.send( form );
	} );
}
