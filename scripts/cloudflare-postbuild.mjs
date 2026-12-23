// Cloudflare Pages post-build step.
//
// adapter-cloudflare's `read()` implementation fetches server assets from the ASSETS binding at
// `/<file>` WITHOUT the app base path, but the build output stores them under
// `<output>/<base>/_app/...`. The `$lib/data` files are only ever read server-side, so move them to
// the output root where `read()` looks for them.
import { readdirSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const base = (process.env.SVELTEKIT_BASE_PATH || '').replace(/^\/|\/$/g, '');
const out = '.svelte-kit/cloudflare';
const rel = join('_app', 'immutable', 'assets');
const from = join(out, base, rel);
const to = join(out, rel);

if (!base) {
	console.log('cloudflare-postbuild: no base path, nothing to do');
	process.exit(0);
}

const names = new Set(
	readdirSync('src/lib/data')
		.filter((f) => /\.(json|xlsx|gz)$/.test(f))
		.map((f) => f.replace(/\.(json|xlsx|gz)$/, ''))
);
// vite emits `<name>.<8 char hash>.<ext>`
const re = /^(.+)\.[A-Za-z0-9_-]{8}\.(json|xlsx|gz)$/;

mkdirSync(to, { recursive: true });
let moved = 0;
for (const f of readdirSync(from)) {
	const m = re.exec(f);
	if (m && names.has(m[1])) {
		renameSync(join(from, f), join(to, f));
		moved++;
	}
}
if (!existsSync(to) || moved === 0) throw new Error('cloudflare-postbuild: moved no data files');
console.log(`cloudflare-postbuild: moved ${moved} data files to ${to}`);
