<?php
namespace WPAC;

defined( 'ABSPATH' ) || exit;

/**
 * Sends people who opted in to the new admin after login and when they open the
 * wp-admin dashboard. "Back to WP Admin" sets a short-lived cookie so the
 * dashboard stops redirecting until they come back to the new admin.
 */
final class Redirect {

	private const BACK_PARAM  = 'wpac-back';
	private const BACK_COOKIE = 'wpac_classic';

	public static function init(): void {
		add_filter( 'login_redirect', array( __CLASS__, 'after_login' ), 20, 3 );
		add_action( 'load-index.php', array( __CLASS__, 'from_dashboard' ) );
		add_action( 'admin_init', array( __CLASS__, 'remember_back' ) );
		add_action( 'admin_bar_menu', array( __CLASS__, 'admin_bar_link' ), 1 );
	}

	/** Where Back to WP Admin goes: the dashboard, without bouncing back here. */
	public static function back_url( string $path = 'index.php' ): string {
		return add_query_arg( self::BACK_PARAM, '1', admin_url( $path ) );
	}

	/**
	 * @param string           $redirect_to The redirect destination URL.
	 * @param string           $requested   The requested redirect destination.
	 * @param \WP_User|\WP_Error $user      The user logging in.
	 */
	public static function after_login( $redirect_to, $requested, $user ) {
		if ( ! $user instanceof \WP_User || ! Optin::is_enabled( $user->ID ) ) {
			return $redirect_to;
		}
		// Respect a specific page the person was heading to; only replace the default dashboard.
		$default = array( '', admin_url(), admin_url( 'index.php' ), admin_url( 'profile.php' ) );
		if ( in_array( $requested, $default, true ) || in_array( $redirect_to, $default, true ) ) {
			self::clear_back_cookie();
			return App::url();
		}
		return $redirect_to;
	}

	public static function remember_back(): void {
		if ( isset( $_GET[ self::BACK_PARAM ] ) && Optin::is_enabled() ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			setcookie( self::BACK_COOKIE, '1', 0, ADMIN_COOKIE_PATH, COOKIE_DOMAIN, is_ssl(), true );
			$_COOKIE[ self::BACK_COOKIE ] = '1';
		}
		if ( isset( $_GET['page'] ) && WPAC_SLUG === $_GET['page'] ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			self::clear_back_cookie();
		}
	}

	public static function from_dashboard(): void {
		if ( ! Optin::is_enabled() || ! empty( $_COOKIE[ self::BACK_COOKIE ] ) || isset( $_GET[ self::BACK_PARAM ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			return;
		}
		wp_safe_redirect( App::url() );
		exit;
	}

	/** A way into the new admin from anywhere in wp-admin. */
	public static function admin_bar_link( \WP_Admin_Bar $bar ): void {
		if ( ! Optin::is_enabled() || ! is_admin() ) {
			return;
		}
		$bar->add_node(
			array(
				'id'    => 'wpac-open',
				'title' => __( 'Open new admin', 'wp-admin-custom' ),
				'href'  => App::url(),
			)
		);
	}

	private static function clear_back_cookie(): void {
		if ( ! empty( $_COOKIE[ self::BACK_COOKIE ] ) && ! headers_sent() ) {
			setcookie( self::BACK_COOKIE, '', time() - 3600, ADMIN_COOKIE_PATH, COOKIE_DOMAIN, is_ssl(), true );
			unset( $_COOKIE[ self::BACK_COOKIE ] );
		}
	}
}
