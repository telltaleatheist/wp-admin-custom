import { useRoute } from '../router';
import { ContentList } from '../content/ContentList';
import { ContentEditor } from '../content/ContentEditor';
import { pageKind, postKind, type Kind } from '../content/types';

/** #/<kind> is the list; #/<kind>/new and #/<kind>/<id> open the editor. */
function ContentScreen( { kind }: { kind: Kind } ) {
	const [ , sub, arg ] = useRoute();
	if ( sub === 'status' && arg ) {
		return <ContentList key={ arg } kind={ kind } initialView={ arg } />;
	}
	if ( sub === 'new' ) {
		return <ContentEditor key="new" kind={ kind } id={ null } />;
	}
	if ( sub && /^\d+$/.test( sub ) ) {
		return <ContentEditor key={ sub } kind={ kind } id={ Number( sub ) } />;
	}
	return <ContentList kind={ kind } />;
}

export const Posts = () => <ContentScreen kind={ postKind } />;
export const Pages = () => <ContentScreen kind={ pageKind } />;
