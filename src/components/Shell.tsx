import { useEffect, useState } from '@wordpress/element';
import type { ReactNode } from 'react';
import { config, wpAdminUrl } from '../config';
import { sections, groupLabels, type Section } from '../sections';
import { href } from '../router';
import { Icon } from './Icon';

interface Props {
	current: Section | undefined;
	children: ReactNode;
}

export function Shell( { current, children }: Props ) {
	const [ navOpen, setNavOpen ] = useState( false );

	// Close the phone drawer whenever the screen changes.
	useEffect( () => setNavOpen( false ), [ current?.id ] );

	useEffect( () => {
		document.title = ( current ? current.label + ' · ' : '' ) + config.siteName;
	}, [ current ] );

	useEffect( () => {
		if ( ! navOpen ) {
			return;
		}
		const onKey = ( e: KeyboardEvent ) => e.key === 'Escape' && setNavOpen( false );
		window.addEventListener( 'keydown', onKey );
		return () => window.removeEventListener( 'keydown', onKey );
	}, [ navOpen ] );

	const groups = Object.keys( groupLabels ) as Section[ 'group' ][];

	return (
		<div className={ 'wpac-shell' + ( navOpen ? ' is-nav-open' : '' ) }>
			<aside className="wpac-nav" aria-label="Main">
				<div className="wpac-nav__brand">
					<span className="wpac-nav__logo" aria-hidden="true">{ config.siteName.charAt( 0 ) }</span>
					<span className="wpac-nav__site">{ config.siteName }</span>
					<button className="wpac-iconbtn wpac-nav__close" onClick={ () => setNavOpen( false ) } aria-label="Close menu">
						<Icon name="close" />
					</button>
				</div>
				<nav className="wpac-nav__list">
					{ groups.map( ( group ) => {
						const items = sections.filter( ( s ) => s.group === group && s.show );
						if ( ! items.length ) {
							return null;
						}
						return (
							<div className="wpac-nav__group" key={ group }>
								{ group !== 'content' && <div className="wpac-nav__heading">{ groupLabels[ group ] }</div> }
								{ items.map( ( s ) => (
									<a
										key={ s.id }
										href={ href( s.id ) }
										className={ 'wpac-nav__item' + ( current?.id === s.id ? ' is-current' : '' ) }
										aria-current={ current?.id === s.id ? 'page' : undefined }
									>
										<Icon name={ s.icon } />
										<span>{ s.label }</span>
									</a>
								) ) }
							</div>
						);
					} ) }
				</nav>
				<div className="wpac-nav__foot">
					<a className="wpac-nav__item" href={ config.siteUrl } target="_blank" rel="noreferrer">
						<Icon name="site" />
						<span>View site</span>
					</a>
					<a className={ 'wpac-nav__item' + ( current?.id === 'profile' ? ' is-current' : '' ) } href={ href( 'profile' ) }>
						<img className="wpac-avatar" src={ config.user.avatar } alt="" width={ 20 } height={ 20 } />
						<span>{ config.user.name }</span>
					</a>
					<a className="wpac-nav__item" href={ config.logoutUrl }>
						<Icon name="logout" />
						<span>Log out</span>
					</a>
				</div>
			</aside>

			<div className="wpac-scrim" onClick={ () => setNavOpen( false ) } aria-hidden="true" />

			<div className="wpac-main">
				<header className="wpac-top">
					<button className="wpac-iconbtn wpac-top__menu" onClick={ () => setNavOpen( true ) } aria-label="Open menu">
						<Icon name="menu" />
					</button>
					<h1 className="wpac-top__title">{ current?.label ?? 'Not found' }</h1>
					<a
						className="wpac-btn wpac-btn--ghost wpac-back"
						href={ wpAdminUrl( current?.wpAdmin ) }
						title="Open this screen in the classic WordPress admin"
					>
						<Icon name="back" size={ 16 } />
						<span className="wpac-back__long">Back to WP Admin</span>
						<span className="wpac-back__short">WP Admin</span>
					</a>
				</header>
				<main className="wpac-content">{ children }</main>
			</div>
		</div>
	);
}
