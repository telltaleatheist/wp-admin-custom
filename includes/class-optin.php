<?php
namespace WPAC;

defined( 'ABSPATH' ) || exit;

/**
 * Who uses the new admin. Each user turns it on for themselves (user meta),
 * so installing the plugin never changes anyone else's admin.
 */
final class Optin {

	public const META = 'wpac_enabled';

	public static function init(): void {
		register_meta(
			'user',
			self::META,
			array(
				'type'          => 'boolean',
				'single'        => true,
				'default'       => false,
				'show_in_rest'  => true,
				'auth_callback' => static fn( $allowed, $key, $user_id ) => current_user_can( 'edit_user', $user_id ),
			)
		);
		add_action( 'personal_options', array( __CLASS__, 'profile_field' ) );
		add_action( 'personal_options_update', array( __CLASS__, 'save_profile_field' ) );
		add_action( 'edit_user_profile_update', array( __CLASS__, 'save_profile_field' ) );
	}

	public static function is_enabled( ?int $user_id = null ): bool {
		$user_id = $user_id ?? get_current_user_id();
		return $user_id > 0 && (bool) get_user_meta( $user_id, self::META, true );
	}

	/** Shown only to people who can write content, the ones the new admin is for. */
	private static function offered_to( \WP_User $user ): bool {
		return user_can( $user, 'edit_posts' );
	}

	public static function profile_field( \WP_User $user ): void {
		if ( ! self::offered_to( $user ) ) {
			return;
		}
		?>
		<tr>
			<th scope="row"><?php esc_html_e( 'New admin', 'wp-admin-custom' ); ?></th>
			<td>
				<label for="wpac_enabled">
					<input type="checkbox" name="wpac_enabled" id="wpac_enabled" value="1" <?php checked( self::is_enabled( $user->ID ) ); ?>>
					<?php esc_html_e( 'Open the new admin after logging in (WP Admin is always one click away)', 'wp-admin-custom' ); ?>
				</label>
			</td>
		</tr>
		<?php
	}

	public static function save_profile_field( int $user_id ): void {
		if ( ! current_user_can( 'edit_user', $user_id ) || ! self::offered_to( get_userdata( $user_id ) ) ) {
			return;
		}
		// The profile form's own nonce (update-user_$user_id) is checked by WordPress before this hook runs.
		update_user_meta( $user_id, self::META, ! empty( $_POST['wpac_enabled'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
	}
}
