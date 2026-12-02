<?php
namespace WPAC;

defined( 'ABSPATH' ) || exit;

/**
 * Hosts the JavaScript app as a full-screen page of its own.
 *
 * The page is registered as a normal admin page (so WordPress checks the login and
 * capability), but on load it prints its own document and exits, so wp-admin's
 * styles, menus and other plugins' admin CSS never reach the app.
 */
final class App {

	public static function init(): void {
		add_action( 'admin_menu', array( __CLASS__, 'register_page' ) );
	}

	public static function url( string $route = '' ): string {
		$url = admin_url( 'admin.php?page=' . WPAC_SLUG );
		return $route ? $url . '#/' . ltrim( $route, '/' ) : $url;
	}

	public static function register_page(): void {
		if ( ! Optin::is_enabled() ) {
			return;
		}
		$hook = add_menu_page(
			__( 'New Admin', 'wp-admin-custom' ),
			__( 'New Admin', 'wp-admin-custom' ),
			'read',
			WPAC_SLUG,
			'__return_null',
			'dashicons-layout',
			1
		);
		add_action( 'load-' . $hook, array( __CLASS__, 'render_document' ) );
	}

	/**
	 * Prints the app's own HTML document and stops wp-admin from rendering.
	 */
	public static function render_document(): void {
		$asset_file = WPAC_DIR . 'build/index.asset.php';
		if ( ! file_exists( $asset_file ) ) {
			wp_die( esc_html__( 'WP Admin Custom has not been built. Run npm run build.', 'wp-admin-custom' ) );
		}
		$asset = require $asset_file;

		wp_register_script( 'wpac-app', WPAC_URL . 'build/index.js', $asset['dependencies'], $asset['version'], true );
		wp_add_inline_script( 'wpac-app', 'window.wpacConfig = ' . wp_json_encode( self::config() ) . ';', 'before' );
		if ( in_array( 'wp-blocks', $asset['dependencies'], true ) ) {
			Content_API::bootstrap_blocks();
		}
		if ( file_exists( WPAC_DIR . 'build/index.css' ) ) {
			wp_register_style( 'wpac-app', WPAC_URL . 'build/index.css', array(), $asset['version'] );
			wp_style_add_data( 'wpac-app', 'rtl', 'replace' );
		}

		nocache_headers();
		header( 'Content-Type: text/html; charset=' . get_option( 'blog_charset' ) );
		?>
<!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="color-scheme" content="light dark">
	<title><?php echo esc_html( get_bloginfo( 'name' ) ); ?></title>
	<?php wp_print_styles( array( 'wpac-app' ) ); ?>
</head>
<body class="wpac-body">
	<div id="wpac-root"></div>
	<noscript><?php esc_html_e( 'This admin needs JavaScript.', 'wp-admin-custom' ); ?> <a href="<?php echo esc_url( Redirect::back_url() ); ?>"><?php esc_html_e( 'Back to WP Admin', 'wp-admin-custom' ); ?></a></noscript>
	<?php wp_print_scripts( array( 'wpac-app' ) ); ?>
</body>
</html>
		<?php
		exit;
	}

	private static function config(): array {
		$user = wp_get_current_user();
		return array(
			'siteName'    => get_bloginfo( 'name' ),
			'siteUrl'     => home_url( '/' ),
			'adminUrl'    => admin_url(),
			'backUrl'     => Redirect::back_url(),
			'logoutUrl'   => wp_logout_url(),
			'restRoot'    => esc_url_raw( rest_url() ),
			'nonce'       => wp_create_nonce( 'wp_rest' ),
			'user'        => array(
				'id'     => $user->ID,
				'name'   => $user->display_name,
				'avatar' => get_avatar_url( $user->ID, array( 'size' => 64 ) ),
			),
			'can'         => array(
				'editPosts'    => current_user_can( 'edit_posts' ),
				'publishPosts' => current_user_can( 'publish_posts' ),
				'editPages'    => current_user_can( 'edit_pages' ),
				'publishPages' => current_user_can( 'publish_pages' ),
				'upload'       => current_user_can( 'upload_files' ),
				'manageTerms'  => current_user_can( 'manage_categories' ),
				'moderate'     => current_user_can( 'moderate_comments' ),
				'themeOptions' => current_user_can( 'edit_theme_options' ),
				'listUsers'    => current_user_can( 'list_users' ),
				'options'      => current_user_can( 'manage_options' ),
				'plugins'      => current_user_can( 'activate_plugins' ),
			),
			'woocommerce' => class_exists( 'WooCommerce' ) && current_user_can( 'edit_shop_orders' ),
			'searchHidden' => Settings_API::search_warning(),
		);
	}
}
