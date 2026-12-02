import { createRoot } from '@wordpress/element';
import { App } from './App';
import './app.css';

const el = document.getElementById( 'wpac-root' );
if ( el ) {
	createRoot( el ).render( <App /> );
}
