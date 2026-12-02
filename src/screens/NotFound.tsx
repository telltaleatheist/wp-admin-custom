import { href } from '../router';

export function NotFound() {
	return (
		<div className="wpac-empty">
			<h2>There's nothing here</h2>
			<p>That address doesn't match any screen.</p>
			<a className="wpac-btn wpac-btn--primary" href={ href( '' ) }>
				Go home
			</a>
		</div>
	);
}
