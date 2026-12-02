import { useEffect, useState } from '@wordpress/element';
import type { ReactNode } from 'react';
import { config, wpAdminUrl } from '../config';
import { sections, groupLabels, navGroups, type Section } from '../sections';
import { href } from '../router';
import { Icon } from './Icon';
import { CreateMenu } from './CreateMenu';
import { JumpTo } from './JumpTo';
import { SiteWarnings } from './SiteWarnings';

interface Props {
	current: Section | undefined;
	children: ReactNode;
}

const isMac = /Mac|iPhone|iPad/.test( navigator.platform );

function NavLink( { section, current }: { section: Section; current: boolean } ) {
	return (
		<a href={ href( section.id ) } className={ 'wpac-nav__item' + ( current ? ' is-current' : '' ) } aria-current={ current ? 'page' : undefined }>
			<Icon name={ section.icon } />
			<span>{ section.label }</span>
		</a>
	);
}

export function Shell( { current, children }: Props ) {
	const [ navOpen, setNavOpen ] = useState( false );
	const [ jumpOpen, setJumpOpen ] = useState( false );

	// Close the phone drawer whenever the screen changes.
	useEffect( () => setNavOpen( false ), [ current?.id ] );

	useEffect( () => {
		document.title = ( current ? current.label + ' · ' : '' ) + config.siteName;
	}, [ current ] );

	useEffect( () => {
		const onKey = ( e: KeyboardEvent ) => {
			if ( ( e.metaKey || e.ctrlKey ) && e.key.toLowerCase() === 'k' ) {
				e.preventDefault();
				setJumpOpen( ( o ) => ! o );
			} else if ( e.key === 'Escape' ) {
				setNavOpen( false );
			}
		};
		window.addEventListener( 'keydown', onKey );
		return () => window.removeEventListener( 'keydown', onKey );
	}, [] );

	const group = current ? groupLabels[ current.group ] : undefined;
	const settings = sections.find( ( s ) => s.id === 'settings' );

	return (
		<div className={ 'wpac-shell' + ( navOpen ? ' is-nav-open' : '' ) }>
			<aside className="wpac-nav" aria-label="Main">
				<div className="wpac-nav__brand">
					<span className="wpac-nav__logo" aria-hidden="true">{ config.siteName.charAt( 0 ) }</span>
					<span className="wpac-nav__site">
						<span className="wpac-nav__name">{ config.siteName }</span>
						<span className="wpac-nav__host">{ new URL( config.siteUrl ).host }</span>
					</span>
					<button className="wpac-iconbtn wpac-nav__close" onClick={ () => setNavOpen( false ) } aria-label="Close menu">
						<Icon name="close" />
					</button>
				</div>

				<div className="wpac-nav__create">
					<CreateMenu />
				</div>

				<nav className="wpac-nav__list">
					{ navGroups.map( ( g ) => {
						const items = sections.filter( ( s ) => s.group === g && s.show );
						if ( ! items.length ) {
							return null;
						}
						return (
							<div className="wpac-nav__group" key={ g }>
								{ groupLabels[ g ] && <div className="wpac-nav__heading">{ groupLabels[ g ] }</div> }
								{ items.map( ( s ) => (
									<NavLink key={ s.id } section={ s } current={ current?.id === s.id } />
								) ) }
							</div>
						);
					} ) }
				</nav>

				<div className="wpac-nav__foot">
					{ settings?.show && <NavLink section={ settings } current={ current?.id === 'settings' } /> }
					<a className="wpac-nav__item" href={ config.siteUrl } target="_blank" rel="noreferrer">
						<Icon name="site" />
						<span>View site</span>
					</a>
					<div className="wpac-nav__me">
						<img className="wpac-avatar" src={ config.user.avatar } alt="" width={ 28 } height={ 28 } />
						<a href={ href( 'profile' ) } className="wpac-nav__me-name">{ config.user.name }</a>
						<a href={ config.logoutUrl } className="wpac-nav__logout">Log out</a>
					</div>
				</div>
			</aside>

			<div className="wpac-scrim" onClick={ () => setNavOpen( false ) } aria-hidden="true" />

			<div className="wpac-main">
				<header className="wpac-top">
					<button className="wpac-iconbtn wpac-top__menu" onClick={ () => setNavOpen( true ) } aria-label="Open menu">
						<Icon name="menu" />
					</button>
					<div className="wpac-top__heading">
						{ group && <span className="wpac-top__crumb">{ group }</span> }
						<h1 className="wpac-top__title">{ current?.label ?? 'Not found' }</h1>
					</div>
					<button className="wpac-jumpbtn" onClick={ () => setJumpOpen( true ) }>
						<Icon name="search" />
						<span className="wpac-jumpbtn__label">Jump to…</span>
						<kbd>{ isMac ? '⌘K' : 'Ctrl K' }</kbd>
					</button>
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
				<SiteWarnings />
				<main className="wpac-content">{ children }</main>
			</div>

			<JumpTo open={ jumpOpen } onClose={ () => setJumpOpen( false ) } />
		</div>
	);
}
