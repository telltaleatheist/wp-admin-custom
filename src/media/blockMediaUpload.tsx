import { useState } from '@wordpress/element';
import { addFilter } from '@wordpress/hooks';
import type { ReactNode } from 'react';
import { MediaModal } from './MediaModal';
import type { MediaFilter } from './MediaGrid';
import type { Media } from './api';

interface MediaUploadProps {
	allowedTypes?: string[];
	multiple?: boolean | 'add';
	value?: number | number[];
	title?: string;
	onSelect: ( media: unknown ) => void;
	onClose?: () => void;
	render: ( args: { open: () => void } ) => ReactNode;
}

/** The shape blocks expect from a media pick (wp.media's attachment JSON). */
function toAttachment( m: Media ) {
	const sizes: Record< string, { url: string; width?: number; height?: number } > = {};
	for ( const [ name, s ] of Object.entries( m.media_details?.sizes ?? {} ) ) {
		sizes[ name ] = { url: s.source_url, width: s.width, height: s.height };
	}
	sizes.full = sizes.full ?? { url: m.source_url, width: m.media_details?.width, height: m.media_details?.height };
	return {
		id: m.id,
		url: m.source_url,
		link: m.link,
		alt: m.alt_text,
		caption: m.caption.raw ?? '',
		title: m.title.raw ?? m.title.rendered,
		mime: m.mime_type,
		type: m.mime_type.split( '/' )[ 0 ],
		subtype: m.mime_type.split( '/' )[ 1 ],
		width: m.media_details?.width,
		height: m.media_details?.height,
		sizes,
	};
}

function WpacMediaUpload( { allowedTypes, multiple, value, title, onSelect, onClose, render }: MediaUploadProps ) {
	const [ open, setOpen ] = useState( false );
	const only = allowedTypes?.length ? ( allowedTypes.map( ( t ) => t.split( '/' )[ 0 ] ).filter( ( t ) => [ 'image', 'video', 'audio', 'application' ].includes( t ) ) as MediaFilter[] ) : undefined;
	const initial = Array.isArray( value ) ? value : value ? [ value ] : [];

	return (
		<>
			{ render( { open: () => setOpen( true ) } ) }
			{ open && (
				<MediaModal
					title={ title ?? 'Choose media' }
					only={ only?.length ? only : undefined }
					multiple={ !! multiple }
					initial={ initial }
					onClose={ () => {
						setOpen( false );
						onClose?.();
					} }
					onChoose={ ( items ) => {
						setOpen( false );
						onSelect( multiple ? items.map( toAttachment ) : toAttachment( items[ 0 ] ) );
					} }
				/>
			) }
		</>
	);
}

let added = false;

/** Gives blocks' "Media Library" buttons WPA's picker instead of wp.media. */
export function registerMediaUpload(): void {
	if ( added ) {
		return;
	}
	added = true;
	addFilter( 'editor.MediaUpload', 'wpac/media-upload', () => WpacMediaUpload );
}
