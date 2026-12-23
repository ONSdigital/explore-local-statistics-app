import vercelAdapter from '@sveltejs/adapter-vercel';
import nodeAdapter from '@sveltejs/adapter-node';
import cloudflareAdapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// custom var to specify the adapter from CI/CD
// (CF_PAGES is set automatically by the Cloudflare Pages build environment)
const adapter = !!process.env.VERCEL
	? vercelAdapter()
	: !!process.env.CF_PAGES || !!process.env.SVELTEKIT_CLOUDFLARE
		? cloudflareAdapter()
		: nodeAdapter();
// custom var to specify the app base path in production
const basePath = process.env.SVELTEKIT_BASE_PATH || '';
// custom var to specify the app assets path in production
const assetsPath = process.env.SVELTEKIT_ASSETS_PATH || '';
// custom var to specify the app version in production
const appVersion = process.env.SVELTEKIT_APP_VERSION || '';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),

	kit: {
		adapter: adapter,
		paths: {
			assets: assetsPath,
			base: basePath,
			// Absolute links: the upstream proxy collapses `//` before the app sees it, so relative
			// links resolved against a browser URL containing `//` would propagate it site-wide.
			relative: false
		},
		// only set the app version if we are given one
		...(appVersion && { version: { name: appVersion } })
	},

	compilerOptions: {
		experimental: {
			async: true
		}
	}
};

export default config;
