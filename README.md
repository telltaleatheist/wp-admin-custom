# WP Admin Custom

A WordPress plugin that replaces wp-admin with a fast, intuitive JavaScript back end.

- Logging in takes you straight to the new admin; a **Back to WP Admin** button always returns you to the original.
- Covers the everyday work: posts, pages, media, tags, categories, menus, widgets, users, the main settings, plugin screens, and WooCommerce orders and products. Anything rarer is one click away in wp-admin.
- Responsive and dynamic: React in the browser on the WordPress REST API, no PHP page reloads.
- Plugins get their own section, and their CSS stays in that section.

Status: early development.

## Developing

Needs Node 20+. No Docker or PHP install needed: the local site runs on [WordPress Playground](https://wordpress.github.io/wordpress-playground/).

```sh
npm install
npm run build        # build the app into build/ (or `npm run dev` to rebuild on save)
npm run site         # local WordPress at http://127.0.0.1:9400, logged in as admin, plugin mounted
npm run typecheck
```

The local site starts fresh each time, with sample posts, categories and a page (see `dev/blueprint.json`).

## Layout

- `wp-admin-custom.php`, `includes/`: the PHP side (hosts the app, login redirect, REST helpers).
- `src/`: the React app (TypeScript), built with `@wordpress/scripts` against WordPress's own React.
- `build/`: compiled output (not committed; built before deploy).

## License

GPL-2.0-or-later
