<?php
namespace WPAC;

defined( 'ABSPATH' ) || exit;

/**
 * GET /wpac/v1/home: everything the Home screen shows, in one call, limited to
 * what the current user can act on.
 */
final class Home_API {

	public static function init(): void {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	public static function routes(): void {
		register_rest_route(
			'wpac/v1',
			'/home',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'get' ),
				'permission_callback' => static fn() => current_user_can( 'edit_posts' ),
			)
		);
	}

	public static function get(): \WP_REST_Response {
		$attention = array();

		// Scheduled posts whose time has passed: cron didn't run (fixes doc #17).
		$missed = get_posts(
			array(
				'post_type'   => array( 'post', 'page' ),
				'post_status' => 'future',
				'numberposts' => 10,
				'date_query'  => array(
					array(
						'column' => 'post_date_gmt',
						'before' => gmdate( 'Y-m-d H:i:s', time() - 60 ),
					),
				),
			)
		);
		$missed = array_values( array_filter( $missed, static fn( $p ) => current_user_can( 'publish_post', $p->ID ) ) );
		if ( $missed ) {
			$attention[] = array(
				'id'    => 'missed',
				'tone'  => 'danger',
				'count' => count( $missed ),
				'title' => _n( 'A scheduled post missed its time', 'Scheduled posts missed their time', count( $missed ), 'wp-admin-custom' ),
				'text'  => __( 'They should be live but aren’t, usually because WordPress’s scheduler didn’t run.', 'wp-admin-custom' ),
				'items' => array_map( array( __CLASS__, 'item' ), $missed ),
			);
		}

		if ( current_user_can( 'moderate_comments' ) ) {
			$waiting = (int) wp_count_comments()->moderated;
			if ( $waiting ) {
				$attention[] = array(
					'id'      => 'comments',
					'tone'    => 'accent',
					'count'   => $waiting,
					'title'   => _n( 'Comment waiting for approval', 'Comments waiting for approval', $waiting, 'wp-admin-custom' ),
					'route'   => 'comments',
					'wpAdmin' => 'edit-comments.php?comment_status=moderated',
				);
			}
		}

		if ( current_user_can( 'edit_others_posts' ) ) {
			$review = (int) wp_count_posts( 'post' )->pending + (int) wp_count_posts( 'page' )->pending;
			if ( $review ) {
				$attention[] = array(
					'id'    => 'review',
					'tone'  => 'accent',
					'count' => $review,
					'title' => _n( 'Post waiting for your review', 'Posts waiting for your review', $review, 'wp-admin-custom' ),
					'route' => 'posts/status/pending',
				);
			}
		}

		if ( current_user_can( 'update_plugins' ) || current_user_can( 'update_themes' ) || current_user_can( 'update_core' ) ) {
			require_once ABSPATH . 'wp-admin/includes/update.php';
			$updates = wp_get_update_data();
			$total   = (int) $updates['counts']['total'];
			if ( $total ) {
				$parts = array();
				$c     = $updates['counts'];
				if ( ! empty( $c['wordpress'] ) ) {
					$parts[] = __( 'WordPress itself', 'wp-admin-custom' );
				}
				if ( ! empty( $c['plugins'] ) ) {
					/* translators: %d: number of plugins */
					$parts[] = sprintf( _n( '%d plugin', '%d plugins', $c['plugins'], 'wp-admin-custom' ), $c['plugins'] );
				}
				if ( ! empty( $c['themes'] ) ) {
					/* translators: %d: number of themes */
					$parts[] = sprintf( _n( '%d theme', '%d themes', $c['themes'], 'wp-admin-custom' ), $c['themes'] );
				}
				if ( ! empty( $c['translations'] ) ) {
					$parts[] = __( 'translations', 'wp-admin-custom' );
				}
				$attention[] = array(
					'id'      => 'updates',
					'tone'    => 'link',
					'count'   => $total,
					'title'   => _n( 'Update available', 'Updates available', $total, 'wp-admin-custom' ),
					'text'    => implode( ', ', $parts ),
					'wpAdmin' => 'update-core.php',
				);
			}
		}

		if ( class_exists( 'WooCommerce' ) && current_user_can( 'edit_shop_orders' ) && function_exists( 'wc_orders_count' ) ) {
			$orders = (int) wc_orders_count( 'processing' );
			if ( $orders ) {
				$attention[] = array(
					'id'      => 'orders',
					'tone'    => 'ok',
					'count'   => $orders,
					'title'   => _n( 'Order to fulfil', 'Orders to fulfil', $orders, 'wp-admin-custom' ),
					'route'   => 'orders',
					'wpAdmin' => 'admin.php?page=wc-orders&status=wc-processing',
				);
			}
		}

		$drafts = get_posts(
			array(
				'post_type'   => array( 'post', 'page' ),
				'post_status' => 'draft',
				'author'      => get_current_user_id(),
				'numberposts' => 5,
				'orderby'     => 'modified',
			)
		);
		$recent = get_posts(
			array(
				'post_type'   => 'post',
				'post_status' => 'publish',
				'numberposts' => 5,
			)
		);
		$upcoming = get_posts(
			array(
				'post_type'   => array( 'post', 'page' ),
				'post_status' => 'future',
				'numberposts' => 5,
				'order'       => 'ASC',
				'date_query'  => array(
					array(
						'column' => 'post_date_gmt',
						'after'  => gmdate( 'Y-m-d H:i:s' ),
					),
				),
			)
		);

		$posts = wp_count_posts( 'post' );
		$pages = wp_count_posts( 'page' );

		return rest_ensure_response(
			array(
				'attention' => $attention,
				'drafts'    => array_map( array( __CLASS__, 'item' ), $drafts ),
				'recent'    => array_map( array( __CLASS__, 'item' ), $recent ),
				'upcoming'  => array_map( array( __CLASS__, 'item' ), $upcoming ),
				'totals'    => array(
					'posts'    => (int) $posts->publish,
					'pages'    => (int) $pages->publish,
					'comments' => (int) wp_count_comments()->approved,
				),
			)
		);
	}

	private static function item( \WP_Post $p ): array {
		return array(
			'id'       => $p->ID,
			'type'     => 'page' === $p->post_type ? 'pages' : 'posts',
			'title'    => html_entity_decode( get_the_title( $p ), ENT_QUOTES ),
			'date'     => self::iso( $p->post_date, $p->post_date_gmt ),
			'modified' => self::iso( $p->post_modified, $p->post_modified_gmt ),
			'link'     => get_permalink( $p ),
		);
	}

	/** Drafts keep an empty GMT date, so fall back to the local date converted. */
	private static function iso( string $local, string $gmt ): string {
		if ( ! $gmt || '0000-00-00 00:00:00' === $gmt ) {
			$gmt = get_gmt_from_date( $local );
		}
		return gmdate( 'c', strtotime( $gmt . ' UTC' ) );
	}
}
