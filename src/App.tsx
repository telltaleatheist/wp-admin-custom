import { useEffect, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { config } from './config';

interface Post {
	id: number;
	title: { rendered: string };
	status: string;
}

export function App() {
	const [ posts, setPosts ] = useState< Post[] | null >( null );

	useEffect( () => {
		apiFetch< Post[] >( { path: '/wp/v2/posts?status=any&per_page=10&context=edit' } ).then( setPosts );
	}, [] );

	return (
		<div className="wpac">
			<h1>{ config.siteName }</h1>
			<p>Signed in as { config.user }.</p>
			<a className="wpac-back" href={ config.adminUrl }>Back to WP Admin</a>
			<ul>
				{ posts === null ? <li>Loading…</li> : posts.map( ( p ) => (
					<li key={ p.id }>{ p.title.rendered } ({ p.status })</li>
				) ) }
			</ul>
		</div>
	);
}
