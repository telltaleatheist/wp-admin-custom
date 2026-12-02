<?php
/**
 * Plugin Name: WP Admin Custom
 * Description: A modern, intuitive JavaScript admin for WordPress. "Back to WP Admin" is always one click away.
 * Version: 0.1.0
 * Requires at least: 6.5
 * Requires PHP: 8.1
 * License: GPL-2.0-or-later
 * Text Domain: wp-admin-custom
 */

defined( 'ABSPATH' ) || exit;

define( 'WPAC_FILE', __FILE__ );
define( 'WPAC_DIR', plugin_dir_path( __FILE__ ) );
define( 'WPAC_URL', plugin_dir_url( __FILE__ ) );
define( 'WPAC_SLUG', 'wp-admin-custom' );

require_once WPAC_DIR . 'includes/class-optin.php';
require_once WPAC_DIR . 'includes/class-redirect.php';
require_once WPAC_DIR . 'includes/class-app.php';
require_once WPAC_DIR . 'includes/class-settings-api.php';
require_once WPAC_DIR . 'includes/class-content-api.php';
require_once WPAC_DIR . 'includes/class-home-api.php';

add_action( 'init', array( 'WPAC\\Optin', 'init' ) );
WPAC\Redirect::init();
WPAC\App::init();
WPAC\Settings_API::init();
WPAC\Content_API::init();
WPAC\Home_API::init();
