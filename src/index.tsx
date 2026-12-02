import { createRoot } from '@wordpress/element';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/saira-condensed/latin-600.css';
import '@fontsource/saira-condensed/latin-700.css';
import { App } from './App';
import { applyTheme, findTheme } from './theme';
import './app.css';

applyTheme( findTheme( window.wpacConfig.theme ) );

const el = document.getElementById( 'wpac-root' );
if ( el ) {
	createRoot( el ).render( <App /> );
}
