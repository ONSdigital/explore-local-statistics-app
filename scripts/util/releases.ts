// IO and git helpers for the release scripts. Pure fingerprint/diff logic is in src/lib/util/releases.ts.
import { execFileSync } from 'child_process';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { csvParse } from 'd3-dsv';
import { stripBom } from './io';
import type { ReleaseLog } from '../../src/lib/util/releases';

export const CUBE_PATH = 'src/lib/data/json-stat.json';
export const RELEASES_PATH = 'src/lib/data/releases.json';
const SUMMARY_PATH = 'src/lib/data/json-stat-summary.json';
const SLUG_CHANGES_PATH = 'scripts/config/slug_changes.csv';

export function git(args: string[], options: { cwd?: string } = {}) {
	return execFileSync('git', args, {
		encoding: 'utf8',
		maxBuffer: 256 * 1024 * 1024,
		stdio: ['ignore', 'pipe', 'pipe'],
		...options
	});
}

export function gitShowJSON(ref: string, path: string) {
	try {
		return JSON.parse(git(['show', `${ref}:${path}`]));
	} catch {
		return null;
	}
}

export function refExists(ref: string) {
	try {
		git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
		return true;
	} catch {
		return false;
	}
}

// Release ids are dates (with an optional -n suffix), so tags sort correctly as strings
// unless a day ever has ten or more releases.
export function latestReleaseTag() {
	const tags = git(['tag', '--list', 'release/*']).split('\n').filter(Boolean).sort();
	return tags.at(-1) ?? null;
}

export function readCubeFile(path = CUBE_PATH) {
	return JSON.parse(readFileSync(path, 'utf8'));
}

export function readReleaseLog(): ReleaseLog {
	return existsSync(RELEASES_PATH)
		? JSON.parse(readFileSync(RELEASES_PATH, 'utf8'))
		: { releases: [] };
}

export function writeReleaseLog(log: ReleaseLog) {
	writeFileSync(RELEASES_PATH, JSON.stringify(log, null, '\t') + '\n');
}

export function readRenames() {
	const rows = csvParse(stripBom(readFileSync(SLUG_CHANGES_PATH, 'utf8')));
	return new Map(
		rows.filter((r) => r.slug_old !== r.slug_new).map((r) => [r.slug_old, r.slug_new])
	);
}

// Written by data:generate, so it matches the committed data even if scripts/raw-data is stale locally.
export function dataRepoCommit(): string | null {
	try {
		return JSON.parse(readFileSync(SUMMARY_PATH, 'utf8')).dataCommit ?? null;
	} catch {
		return null;
	}
}

// A same-day second release gets "-2", then "-3", and so on.
export function uniqueId(date: string, taken: Set<string>) {
	if (!taken.has(date)) return date;
	let n = 2;
	while (taken.has(`${date}-${n}`)) n++;
	return `${date}-${n}`;
}

export function parseArgs(argv: string[]) {
	const args: Record<string, string | boolean> = {};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (!arg.startsWith('--')) continue;
		const [key, inline] = arg.slice(2).split('=');
		if (inline !== undefined) args[key] = inline;
		else if (argv[i + 1] && !argv[i + 1].startsWith('--')) args[key] = argv[++i];
		else args[key] = true;
	}
	return args;
}

export function summarise(items: { changes: string[] }[]) {
	const counts: Record<string, number> = {};
	for (const item of items) for (const c of item.changes) counts[c] = (counts[c] || 0) + 1;
	return Object.entries(counts)
		.map(([k, v]) => `${k}: ${v}`)
		.join(', ');
}
