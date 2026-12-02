import { wpAdminUrl } from '../config';
import type { Section } from '../sections';
import { Icon } from '../components/Icon';

/** Stands in for a section that has not been built yet. */
export function Placeholder( { section }: { section: Section } ) {
	return (
		<div className="wpac-empty">
			<div className="wpac-empty__icon">
				<Icon name={ section.icon } size={ 28 } />
			</div>
			<h2>{ section.label } is on its way</h2>
			<p>This screen hasn't been built yet. Until it is, it opens in the classic admin.</p>
			<a className="wpac-btn wpac-btn--primary" href={ wpAdminUrl( section.wpAdmin ) }>
				Open { section.label } in WP Admin
				<Icon name="external" size={ 16 } />
			</a>
		</div>
	);
}
