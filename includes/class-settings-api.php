<?php
namespace WPAC;

defined( 'ABSPATH' ) || exit;

/**
 * GET/POST /wpac/v1/settings: the site settings in plain-words keys.
 *
 * Core's /wp/v2/settings leaves out the search-engine switch, permalinks and most
 * discussion options, and changing permalinks needs a rewrite flush, so the app
 * talks to this route instead. Each key maps to WordPress options here and only here.
 */
final class Settings_API {

	private const NS = 'wpac/v1';

	private const PERMALINKS = array( '', '/%postname%/', '/%year%/%monthnum%/%postname%/', '/%year%/%monthnum%/%day%/%postname%/', '/%category%/%postname%/' );

	public static function init(): void {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	public static function routes(): void {
		register_rest_route(
			self::NS,
			'/settings',
			array(
				array(
					'methods'             => 'GET',
					'callback'            => array( __CLASS__, 'get' ),
					'permission_callback' => array( __CLASS__, 'can' ),
				),
				array(
					'methods'             => 'POST',
					'callback'            => array( __CLASS__, 'update' ),
					'permission_callback' => array( __CLASS__, 'can' ),
				),
			)
		);
	}

	public static function can(): bool {
		return current_user_can( 'manage_options' );
	}

	/** The current values, plus what the pickers need. */
	public static function get(): \WP_REST_Response {
		return rest_ensure_response(
			array(
				'values'  => self::values(),
				'choices' => self::choices(),
			)
		);
	}

	public static function values(): array {
		$moderate     = (bool) get_option( 'comment_moderation' );
		$default_open = 'open' === get_option( 'default_comment_status' );
		if ( ! $default_open ) {
			$comments = 'off';
		} elseif ( $moderate ) {
			$comments = 'approve';
		} else {
			$comments = 'open';
		}

		return array(
			'title'             => get_option( 'blogname' ),
			'tagline'           => get_option( 'blogdescription' ),
			'siteAddress'       => home_url(),
			'adminEmail'        => get_option( 'admin_email' ),
			'timezone'          => self::timezone(),
			'dateFormat'        => get_option( 'date_format' ),
			'timeFormat'        => get_option( 'time_format' ),
			'startOfWeek'       => (int) get_option( 'start_of_week' ),
			'homepage'          => 'page' === get_option( 'show_on_front' ) ? 'page' : 'posts',
			'homepagePage'      => (int) get_option( 'page_on_front' ),
			'postsPage'         => (int) get_option( 'page_for_posts' ),
			'postsPerPage'      => (int) get_option( 'posts_per_page' ),
			'defaultCategory'   => (int) get_option( 'default_category' ),
			'searchVisible'     => (bool) get_option( 'blog_public' ),
			'hiddenOnPurpose'   => (bool) get_option( 'wpac_hidden_on_purpose' ),
			'permalinks'        => (string) get_option( 'permalink_structure' ),
			'comments'          => $comments,
			'commentsNeedName'  => (bool) get_option( 'require_name_email' ),
			'commentsLoggedIn'  => (bool) get_option( 'comment_registration' ),
			'commentsThreaded'  => (bool) get_option( 'thread_comments' ),
			'commentsCloseDays' => get_option( 'close_comments_for_old_posts' ) ? (int) get_option( 'close_comments_days_old' ) : 0,
		);
	}

	private static function timezone(): string {
		$tz = get_option( 'timezone_string' );
		if ( $tz ) {
			return $tz;
		}
		$offset = (float) get_option( 'gmt_offset' );
		if ( 0.0 === $offset ) {
			return 'UTC';
		}
		$hours   = (int) $offset;
		$minutes = abs( ( $offset - $hours ) * 60 );
		return sprintf( 'UTC%+d%s', $hours, $minutes ? ':' . str_pad( (string) $minutes, 2, '0' ) : '' );
	}

	private static function choices(): array {
		$pages = get_pages(
			array(
				'post_status' => 'publish',
				'sort_column' => 'post_title',
			)
		);
		$latest = get_posts(
			array(
				'numberposts' => 1,
				'post_status' => 'publish',
			)
		);
		$sample      = $latest ? $latest[0] : null;
		$sample_slug = $sample ? $sample->post_name : 'hello-world';
		$sample_cat  = 'news';
		$sample_date = $sample ? strtotime( $sample->post_date ) : time();
		if ( $sample ) {
			$cats = get_the_category( $sample->ID );
			if ( $cats ) {
				$sample_cat = $cats[0]->slug;
			}
		}

		return array(
			'pages'      => array_map(
				static fn( $p ) => array(
					'id'    => $p->ID,
					'title' => $p->post_title ? $p->post_title : __( '(no title)', 'wp-admin-custom' ),
				),
				$pages
			),
			'categories' => array_map(
				static fn( $t ) => array(
					'id'   => $t->term_id,
					'name' => $t->name,
				),
				get_categories( array( 'hide_empty' => false ) )
			),
			'timezones'  => array_merge( array( 'UTC' ), \DateTimeZone::listIdentifiers() ),
			'permalinkExamples' => array(
				''                               => home_url( '/?p=123' ),
				'/%postname%/'                   => home_url( '/' . $sample_slug . '/' ),
				'/%year%/%monthnum%/%postname%/' => home_url( gmdate( '/Y/m/', $sample_date ) . $sample_slug . '/' ),
				'/%year%/%monthnum%/%day%/%postname%/' => home_url( gmdate( '/Y/m/d/', $sample_date ) . $sample_slug . '/' ),
				'/%category%/%postname%/'        => home_url( '/' . $sample_cat . '/' . $sample_slug . '/' ),
			),
			'dateFormats' => array_map(
				static fn( $f ) => array(
					'format'  => $f,
					'example' => date_i18n( $f ),
				),
				array( 'F j, Y', 'j F Y', 'Y-m-d', 'm/d/Y', 'd/m/Y' )
			),
			'timeFormats' => array_map(
				static fn( $f ) => array(
					'format'  => $f,
					'example' => date_i18n( $f ),
				),
				array( 'g:i a', 'g:i A', 'H:i' )
			),
		);
	}

	/** Saves the keys sent, after checking every one. Unknown keys are refused. */
	public static function update( \WP_REST_Request $request ) {
		$in = $request->get_json_params();
		if ( ! is_array( $in ) ) {
			return new \WP_Error( 'wpac_bad_request', __( 'Send the settings as JSON.', 'wp-admin-custom' ), array( 'status' => 400 ) );
		}

		$writes = array();
		$flush  = false;

		foreach ( $in as $key => $value ) {
			switch ( $key ) {
				case 'title':
					$writes['blogname'] = sanitize_text_field( (string) $value );
					break;
				case 'tagline':
					$writes['blogdescription'] = sanitize_text_field( (string) $value );
					break;
				case 'timezone':
					$value = (string) $value;
					if ( 'UTC' === $value ) {
						$writes['timezone_string'] = '';
						$writes['gmt_offset']      = 0;
					} elseif ( in_array( $value, \DateTimeZone::listIdentifiers(), true ) ) {
						$writes['timezone_string'] = $value;
					} else {
						return self::invalid( $key );
					}
					break;
				case 'dateFormat':
				case 'timeFormat':
					$value = sanitize_option( 'date_format', (string) $value );
					if ( '' === $value ) {
						return self::invalid( $key );
					}
					$writes[ 'dateFormat' === $key ? 'date_format' : 'time_format' ] = $value;
					break;
				case 'startOfWeek':
					$value = (int) $value;
					if ( $value < 0 || $value > 6 ) {
						return self::invalid( $key );
					}
					$writes['start_of_week'] = $value;
					break;
				case 'homepage':
					if ( ! in_array( $value, array( 'posts', 'page' ), true ) ) {
						return self::invalid( $key );
					}
					$writes['show_on_front'] = $value;
					break;
				case 'homepagePage':
				case 'postsPage':
					$value = (int) $value;
					if ( $value && ( 'page' !== get_post_type( $value ) || 'publish' !== get_post_status( $value ) ) ) {
						return self::invalid( $key );
					}
					$writes[ 'homepagePage' === $key ? 'page_on_front' : 'page_for_posts' ] = $value;
					break;
				case 'postsPerPage':
					$value = (int) $value;
					if ( $value < 1 || $value > 100 ) {
						return self::invalid( $key );
					}
					$writes['posts_per_page'] = $value;
					break;
				case 'defaultCategory':
					$value = (int) $value;
					if ( ! term_exists( $value, 'category' ) ) {
						return self::invalid( $key );
					}
					$writes['default_category'] = $value;
					break;
				case 'searchVisible':
					$writes['blog_public'] = $value ? 1 : 0;
					if ( $value ) {
						$writes['wpac_hidden_on_purpose'] = 0;
					}
					break;
				case 'hiddenOnPurpose':
					$writes['wpac_hidden_on_purpose'] = $value ? 1 : 0;
					break;
				case 'permalinks':
					$value = (string) $value;
					if ( ! in_array( $value, self::PERMALINKS, true ) ) {
						$value = sanitize_option( 'permalink_structure', $value );
						if ( '' === $value || false === strpos( $value, '%' ) ) {
							return self::invalid( $key );
						}
					}
					$writes['permalink_structure'] = $value;
					$flush                         = true;
					break;
				case 'comments':
					if ( 'off' === $value ) {
						$writes['default_comment_status'] = 'closed';
					} elseif ( 'approve' === $value ) {
						$writes['default_comment_status']      = 'open';
						$writes['comment_moderation']          = 1;
						$writes['comment_previously_approved'] = 0;
					} elseif ( 'open' === $value ) {
						$writes['default_comment_status']      = 'open';
						$writes['comment_moderation']          = 0;
						$writes['comment_previously_approved'] = 1;
					} else {
						return self::invalid( $key );
					}
					break;
				case 'commentsNeedName':
					$writes['require_name_email'] = $value ? 1 : 0;
					break;
				case 'commentsLoggedIn':
					$writes['comment_registration'] = $value ? 1 : 0;
					break;
				case 'commentsThreaded':
					$writes['thread_comments'] = $value ? 1 : 0;
					break;
				case 'commentsCloseDays':
					$value = (int) $value;
					if ( $value < 0 || $value > 3650 ) {
						return self::invalid( $key );
					}
					$writes['close_comments_for_old_posts'] = $value ? 1 : 0;
					if ( $value ) {
						$writes['close_comments_days_old'] = $value;
					}
					break;
				default:
					return new \WP_Error(
						'wpac_unknown_setting',
						/* translators: %s: a setting's key */
						sprintf( __( 'There is no setting called %s.', 'wp-admin-custom' ), $key ),
						array( 'status' => 400 )
					);
			}
		}

		foreach ( $writes as $option => $value ) {
			update_option( $option, $value );
		}

		if ( $flush ) {
			global $wp_rewrite;
			$wp_rewrite->set_permalink_structure( $writes['permalink_structure'] );
			flush_rewrite_rules( false );
		}

		return self::get();
	}

	/** Search engines are blocked and nobody has said that's deliberate. */
	public static function search_warning(): bool {
		return ! get_option( 'blog_public' ) && ! get_option( 'wpac_hidden_on_purpose' );
	}

	private static function invalid( string $key ): \WP_Error {
		return new \WP_Error(
			'wpac_invalid_setting',
			/* translators: %s: a setting's key */
			sprintf( __( 'That value for %s isn\'t allowed.', 'wp-admin-custom' ), $key ),
			array(
				'status' => 400,
				'key'    => $key,
			)
		);
	}
}
