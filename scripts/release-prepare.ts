// Writes (or replaces) the pending release in src/lib/data/releases.json by comparing the built
// data with the last release. Run on develop as part of the main <- develop PR, after `data:build`.
//
//   npm run release:prepare -- --date 2026-12-14 [--baseline <git ref>]
//
// The baseline defaults to the latest release/* tag, falling back to origin/main.
// See scripts/managing-updates.md.
import {
	dataHash,
	diffFingerprints,
	fingerprintCube,
	isIsoDate,
	type Release
} from '../src/lib/util/releases';
import {
	CUBE_PATH,
	RELEASES_PATH,
	dataRepoCommit,
	gitShowJSON,
	latestReleaseTag,
	parseArgs,
	readCubeFile,
	readReleaseLog,
	readRenames,
	refExists,
	summarise,
	uniqueId,
	writeReleaseLog
} from './util/releases';

const args = parseArgs(process.argv.slice(2));
const date = args.date;
if (typeof date !== 'string' || !isIsoDate(date)) {
	console.error('Usage: npm run release:prepare -- --date YYYY-MM-DD [--baseline <git ref>]');
	process.exit(1);
}

const baselineRef =
	typeof args.baseline === 'string' ? args.baseline : (latestReleaseTag() ?? 'origin/main');
if (!refExists(baselineRef)) {
	console.error(
		`Baseline "${baselineRef}" not found. Run "git fetch --tags origin" and try again.`
	);
	process.exit(1);
}

const baseCube = gitShowJSON(baselineRef, CUBE_PATH);
if (!baseCube) {
	console.error(`Couldn't read ${CUBE_PATH} at "${baselineRef}".`);
	process.exit(1);
}

const prevFingerprints = fingerprintCube(baseCube);
const curFingerprints = fingerprintCube(readCubeFile());
const baseHash = dataHash(prevFingerprints);

// Everything from the release matching the baseline's data downwards is already released;
// anything above it is a pending release from an earlier run of this script, to be replaced.
const log = readReleaseLog();
const anchor = log.releases.findIndex((r) => r.dataHash === baseHash);
if (anchor === -1 && log.releases.length) {
	console.error(
		`No release in ${RELEASES_PATH} matches the data at "${baselineRef}".\n` +
			'Check the baseline is the last release (pass --baseline), or that releases.json is up to date with main.'
	);
	process.exit(1);
}
const pending = anchor === -1 ? [] : log.releases.slice(0, anchor);
const released = anchor === -1 ? [] : log.releases.slice(anchor);
if (pending.length > 1)
	console.warn(`Found ${pending.length} pending releases; replacing them all with one release.`);

const items = diffFingerprints(prevFingerprints, curFingerprints, readRenames());

if (!items.length) {
	writeReleaseLog({ releases: released });
	console.log(`No data changes since "${baselineRef}", so no release was created.`);
	if (pending.length)
		console.log(`Removed pending release(s): ${pending.map((r) => r.id).join(', ')}`);
	process.exit(0);
}

// Keep hand-written summary and notes from the previous run.
const previous = pending[0];
const notes = new Map((previous?.items || []).map((i) => [i.slug, i.note]));
for (const item of items) {
	const note = notes.get(item.slug);
	if (note) item.note = note;
}

const id = uniqueId(date, new Set(released.map((r) => r.id)));
const release: Release = {
	id,
	date,
	dataHash: dataHash(curFingerprints),
	dataCommit: dataRepoCommit(),
	summary: previous?.summary ?? null,
	items
};

writeReleaseLog({ releases: [release, ...released] });

console.log(`Wrote release ${id} to ${RELEASES_PATH} (compared with "${baselineRef}").`);
console.log(`${items.length} indicators changed - ${summarise(items)}`);
if (!release.dataCommit)
	console.warn('No dataCommit in json-stat-summary.json (re-run data:build to add it).');
console.log(
	`\nAt go-live, tag the merge commit on main:\n  git tag release/${id} <merge commit> && git push origin release/${id}`
);
