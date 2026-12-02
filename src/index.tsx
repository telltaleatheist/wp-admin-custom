import { createRoot } from '@wordpress/element';
import { App } from './App';
import './style.css';

const el = document.getElementById( 'wpac-root' );
if ( el ) {
	createRoot( el ).render( <App /> );
}
