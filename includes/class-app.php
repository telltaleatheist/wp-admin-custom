<?php
namespace WPAC;

defined( 'ABSPATH' ) || exit;

/**
 * Hosts the JavaScript app on its own admin page.
 */
final class App {

	public static function init(): void {
		add_action( 'admin_menu', array( __CLASS__, 'register_page' ) );
	}

	public static function register_page(): void {
		$hook = add_menu_page(
			__( 'New Admin', 'wp-admin-custom' ),
			__( 'New Admin', 'wp-admin-custom' ),
			'read',
			WPAC_SLUG,
			array( __CLASS__, 'render' ),
			'dashicons-layout',
			1
		);
		add_action( 'admin_enqueue_scripts', static function ( $current ) use ( $hook ) {
			if ( $current === $hook ) {
				self::enqueue();
			}
		} );
	}

	private static function enqueue(): void {
		$asset_file = WPAC_DIR . 'build/index.asset.php';
		if ( ! file_exists( $asset_file ) ) {
			return;
		}
		$asset = require $asset_file;
		wp_enqueue_script( 'wpac-app', WPAC_URL . 'build/index.js', $asset['dependencies'], $asset['version'], true );
		if ( file_exists( WPAC_DIR . 'build/index.css' ) ) {
			wp_enqueue_style( 'wpac-app', WPAC_URL . 'build/index.css', array(), $asset['version'] );
		}
		wp_add_inline_script(
			'wpac-app',
			'window.wpacConfig = ' . wp_json_encode(
				array(
					'siteName'  => get_bloginfo( 'name' ),
					'adminUrl'  => admin_url(),
					'restRoot'  => esc_url_raw( rest_url() ),
					'nonce'     => wp_create_nonce( 'wp_rest' ),
					'user'      => wp_get_current_user()->display_name,
				)
			) . ';',
			'before'
		);
	}

	public static function render(): void {
		if ( ! file_exists( WPAC_DIR . 'build/index.js' ) ) {
			echo '<div class="notice notice-error"><p>WP Admin Custom has not been built. Run <code>npm run build</code>.</p></div>';
			return;
		}
		echo '<div id="wpac-root"></div>';
	}
}
