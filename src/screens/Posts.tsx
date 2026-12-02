import { useRoute } from '../router';
import { ContentList } from '../content/ContentList';
import { ContentEditor } from '../content/ContentEditor';
import { postKind } from '../content/types';

/** #/posts is the list; #/posts/new and #/posts/<id> open the editor. */
export function Posts() {
	const [ , sub ] = useRoute();
	if ( sub === 'new' ) {
		return <ContentEditor key="new" kind={ postKind } id={ null } />;
	}
	if ( sub && /^\d+$/.test( sub ) ) {
		return <ContentEditor key={ sub } kind={ postKind } id={ Number( sub ) } />;
	}
	return <ContentList kind={ postKind } />;
}
