<?php
namespace WPAC;

defined( 'ABSPATH' ) || exit;

/**
 * The few things the posts and pages screens need that core's REST API lacks:
 * - /wpac/v1/content-summary: counts per status and the list of authors, in one call
 * - /wpac/v1/content/<id>/restore: take a post out of the trash the way wp-admin does
 * - /wpac/v1/editor-settings: the block editor's settings for one post, including the
 *   theme's content styles for the editor's iframe
 */
final class Content_API {

	private const NS = 'wpac/v1';

	public static function init(): void {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	public static function routes(): void {
		register_rest_route(
			self::NS,
			'/content-summary',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'summary' ),
				'permission_callback' => array( __CLASS__, 'can_edit_type' ),
				'args'                => array(
					'type' => array(
						'type'    => 'string',
						'default' => 'post',
					),
				),
			)
		);
		register_rest_route(
			self::NS,
			'/content/(?P<id>\d+)/restore',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'restore' ),
				'permission_callback' => static fn( \WP_REST_Request $r ) => current_user_can( 'delete_post', (int) $r['id'] ),
				'args'                => array(
					'previous' => array(
						'type'    => 'boolean',
						'default' => false,
					),
				),
			)
		);
		register_rest_route(
			self::NS,
			'/media-months',
			array(
				'methods'             => 'GET',
				'callback'            => static function () {
					global $wpdb;
					$months = $wpdb->get_col( "SELECT DISTINCT DATE_FORMAT( post_date, '%Y-%m' ) AS m FROM {$wpdb->posts} WHERE post_type = 'attachment' ORDER BY m DESC" );
					return rest_ensure_response( $months );
				},
				'permission_callback' => static fn() => current_user_can( 'upload_files' ),
			)
		);
		register_rest_route(
			self::NS,
			'/comment-counts',
			array(
				'methods'             => 'GET',
				'callback'            => static function () {
					$c = wp_count_comments();
					return rest_ensure_response(
						array(
							'hold'    => (int) $c->moderated,
							'approve' => (int) $c->approved,
							'spam'    => (int) $c->spam,
							'trash'   => (int) $c->trash,
						)
					);
				},
				'permission_callback' => static fn() => current_user_can( 'moderate_comments' ),
			)
		);
		register_rest_route(
			self::NS,
			'/editor-settings',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'editor_settings' ),
				'permission_callback' => static function ( \WP_REST_Request $r ) {
					$id = (int) $r['post'];
					return $id ? current_user_can( 'edit_post', $id ) : current_user_can( 'edit_posts' );
				},
				'args'                => array(
					'post' => array(
						'type'    => 'integer',
						'default' => 0,
					),
				),
			)
		);
	}

	public static function can_edit_type( \WP_REST_Request $r ): bool {
		$type = get_post_type_object( (string) $r['type'] );
		return $type && $type->show_in_rest && current_user_can( $type->cap->edit_posts );
	}

	public static function summary( \WP_REST_Request $r ): \WP_REST_Response {
		global $wpdb;
		$type   = (string) $r['type'];
		$counts = (array) wp_count_posts( $type, 'readable' );
		$out    = array();
		foreach ( array( 'publish', 'future', 'draft', 'pending', 'private', 'trash' ) as $status ) {
			$out[ $status ] = isset( $counts[ $status ] ) ? (int) $counts[ $status ] : 0;
		}
		$out['all'] = $out['publish'] + $out['future'] + $out['draft'] + $out['pending'] + $out['private'];

		$author_ids = $wpdb->get_col(
			$wpdb->prepare(
				"SELECT DISTINCT post_author FROM {$wpdb->posts} WHERE post_type = %s AND post_status NOT IN ('auto-draft','inherit')",
				$type
			)
		);
		$authors = array();
		foreach ( $author_ids as $id ) {
			$user = get_userdata( (int) $id );
			if ( $user ) {
				$authors[] = array(
					'id'   => $user->ID,
					'name' => $user->display_name,
				);
			}
		}
		usort( $authors, static fn( $a, $b ) => strcasecmp( $a['name'], $b['name'] ) );

		return rest_ensure_response(
			array(
				'counts'    => $out,
				'authors'   => $authors,
				'templates' => self::templates( $type ),
			)
		);
	}

	/** The templates a post of this type can use, by slug, with readable names. */
	private static function templates( string $type ): array {
		$out = array();
		foreach ( wp_get_theme()->get_page_templates( null, $type ) as $file => $name ) {
			$out[] = array(
				'slug' => $file,
				'name' => $name,
			);
		}
		if ( wp_is_block_theme() ) {
			// Core usually lists these in get_page_templates() already.
			$seen = wp_list_pluck( $out, 'slug' );
			foreach ( get_block_templates( array( 'post_type' => $type ), 'wp_template' ) as $t ) {
				if ( ! $t->is_custom || in_array( $t->slug, $seen, true ) ) {
					continue;
				}
				$out[] = array(
					'slug' => $t->slug,
					'name' => $t->title ? $t->title : $t->slug,
				);
			}
		}
		return $out;
	}

	public static function restore( \WP_REST_Request $r ) {
		$id   = (int) $r['id'];
		$post = get_post( $id );
		if ( ! $post || 'trash' !== $post->post_status ) {
			return new \WP_Error( 'wpac_not_trashed', __( 'That isn’t in the trash.', 'wp-admin-custom' ), array( 'status' => 400 ) );
		}
		// Undo puts it back exactly as it was; a later restore comes back as a draft, as in wp-admin.
		$previous = (bool) $r['previous'];
		if ( $previous ) {
			add_filter( 'wp_untrash_post_status', 'wp_untrash_post_set_previous_status', 10, 3 );
		}
		$ok = wp_untrash_post( $id );
		if ( $previous ) {
			remove_filter( 'wp_untrash_post_status', 'wp_untrash_post_set_previous_status', 10 );
		}
		if ( ! $ok ) {
			return new \WP_Error( 'wpac_restore_failed', __( 'It couldn’t be restored.', 'wp-admin-custom' ), array( 'status' => 500 ) );
		}
		return rest_ensure_response(
			array(
				'id'     => $id,
				'status' => get_post_status( $id ),
			)
		);
	}

	public static function editor_settings( \WP_REST_Request $r ): \WP_REST_Response {
		// Core copies the registered styles and scripts into the editor's iframe; outside
		// wp-admin they may not exist yet in a REST request.
		wp_styles();
		wp_scripts();

		$post    = (int) $r['post'] ? get_post( (int) $r['post'] ) : null;
		$context = new \WP_Block_Editor_Context(
			array(
				'name' => 'core/edit-post',
				'post' => $post,
			)
		);
		$settings = get_block_editor_settings( array(), $context );

		// The editor's own chrome (toolbars, inserter, sidebar controls). The app adds
		// these to the page only when an editor opens, so other screens stay light.
		$settings['wpacStyles'] = self::style_urls( array( 'wp-components', 'wp-block-editor', 'wp-edit-blocks', 'wp-format-library' ) );

		return rest_ensure_response( $settings );
	}

	/** Each stylesheet's URL, dependencies first. */
	private static function style_urls( array $handles ): array {
		$styles = wp_styles();
		$styles->all_deps( $handles );
		$urls = array();
		foreach ( $styles->to_do as $handle ) {
			$dep = $styles->registered[ $handle ] ?? null;
			if ( ! $dep || ! $dep->src ) {
				continue;
			}
			$src = $dep->src;
			if ( ! preg_match( '#^(https?:)?//#', $src ) ) {
				$src = $styles->base_url . $src;
			}
			$ver    = $dep->ver ? $dep->ver : $styles->default_version;
			$urls[] = add_query_arg( 'ver', $ver, $src );
		}
		$styles->to_do = array();
		return $urls;
	}

	/**
	 * What core's post editor prints before it starts: the server's block
	 * definitions (dynamic and plugin blocks) and the block categories.
	 */
	public static function bootstrap_blocks(): void {
		wp_add_inline_script(
			'wp-blocks',
			sprintf( 'wp.blocks.unstable__bootstrapServerSideBlockDefinitions( %s );', wp_json_encode( get_block_editor_server_block_settings() ) ),
			'after'
		);
		wp_add_inline_script(
			'wp-blocks',
			sprintf( 'wp.blocks.setCategories( %s );', wp_json_encode( get_block_categories( new \WP_Block_Editor_Context( array( 'name' => 'core/edit-post' ) ) ) ) ),
			'after'
		);
	}
}
