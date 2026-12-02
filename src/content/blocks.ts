import apiFetch from '@wordpress/api-fetch';
import { getBlockTypes } from '@wordpress/blocks';
import { registerCoreBlocks } from '@wordpress/block-library';
import '@wordpress/format-library';
import { uploadMedia } from '@wordpress/media-utils';
import { registerMediaUpload } from '../media/blockMediaUpload';

/** Core's blocks, registered once for the whole app. */
export function ensureBlocks(): void {
	registerMediaUpload();
	if ( ! getBlockTypes().some( ( b ) => b.name === 'core/paragraph' ) ) {
		registerCoreBlocks();
	}
}

export type EditorSettings = Record< string, unknown > & { wpacStyles?: string[]; styles?: unknown[] };

const cache = new Map< number, Promise< EditorSettings > >();

/** The block editor's settings for one post, plus its stylesheets added to the page once. */
export function loadEditorSettings( postId: number ): Promise< EditorSettings > {
	let p = cache.get( postId );
	if ( ! p ) {
		p = apiFetch< EditorSettings >( { path: '/wpac/v1/editor-settings?post=' + postId } ).then( async ( s ) => {
			await addStyles( s.wpacStyles ?? [] );
			return {
				...s,
				mediaUpload: ( { filesList, onFileChange, allowedTypes, onError }: {
					filesList: FileList | File[];
					onFileChange: ( files: unknown[] ) => void;
					allowedTypes?: string[];
					onError?: ( message: string ) => void;
				} ) =>
					uploadMedia( {
						filesList: Array.from( filesList ),
						onFileChange,
						allowedTypes,
						onError: ( e: { message: string } ) => onError?.( e.message ),
					} ),
			};
		} );
		cache.set( postId, p );
	}
	return p;
}

function addStyles( urls: string[] ): Promise< unknown > {
	return Promise.all(
		urls.map( ( url ) => {
			if ( document.querySelector( `link[data-wpac-editor="${ CSS.escape( url ) }"]` ) ) {
				return Promise.resolve();
			}
			return new Promise( ( resolve ) => {
				const link = document.createElement( 'link' );
				link.rel = 'stylesheet';
				link.href = url;
				link.dataset.wpacEditor = url;
				link.onload = resolve;
				link.onerror = resolve;
				// Before the app's own stylesheet, so WPA's rules win where they meet.
				const ours = document.querySelector( 'link#wpac-app-css' );
				document.head.insertBefore( link, ours );
			} );
		} )
	);
}
