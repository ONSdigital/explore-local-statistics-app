// One-off: rebuilds the release history in src/lib/data/releases.json from merges to main that
// changed the data. Dates are merge dates, so entries are marked "backfilled".
//
//   npm run release:backfill -- [--ref origin/main] [--force] [--tag]
//
// --force overwrites an existing releases.json; --tag creates local release/* tags (not pushed).
import { existsSync } from 'fs';
import {
	dataHash,
	diffFingerprints,
	fingerprintCube,
	type Fingerprint,
	type Release
} from '../src/lib/util/releases';
import {
	CUBE_PATH,
	RELEASES_PATH,
	git,
	gitShowJSON,
	parseArgs,
	readRenames,
	refExists,
	summarise,
	uniqueId,
	writeReleaseLog
} from './util/releases';

const args = parseArgs(process.argv.slice(2));
const ref = typeof args.ref === 'string' ? args.ref : 'origin/main';

if (existsSync(RELEASES_PATH) && !args.force) {
	console.error(`${RELEASES_PATH} already exists. Pass --force to overwrite it.`);
	process.exit(1);
}
if (!refExists(ref)) {
	console.error(`"${ref}" not found.`);
	process.exit(1);
}

const commits = git(['log', '--first-parent', '--format=%H %cs', ref, '--', CUBE_PATH])
	.split('\n')
	.filter(Boolean)
	.map((line) => {
		const [hash, date] = line.split(' ');
		return { hash, date };
	})
	.reverse();

const renames = readRenames();
const releases: Release[] = [];
const taken = new Set<string>();
let prev: Map<string, Fingerprint> = new Map();

for (const { hash, date } of commits) {
	const cube = gitShowJSON(hash, CUBE_PATH);
	if (!cube) {
		console.warn(`${hash.slice(0, 9)} ${date}: couldn't read data, skipped.`);
		continue;
	}
	const cur = fingerprintCube(cube);
	const items = diffFingerprints(prev, cur, renames);
	prev = cur;
	if (!items.length) {
		console.log(`${hash.slice(0, 9)} ${date}: no data changes, skipped.`);
		continue;
	}
	const id = uniqueId(date, taken);
	taken.add(id);
	const dataCommit = gitShowJSON(hash, 'scripts/config/data-repo-version.json')?.commitHash ?? null;
	releases.push({
		id,
		date,
		dataHash: dataHash(cur),
		dataCommit,
		commit: hash,
		backfilled: true,
		summary: null,
		items
	});
	console.log(`${hash.slice(0, 9)} ${id}: ${items.length} indicators - ${summarise(items)}`);
}

releases.reverse();
writeReleaseLog({ releases });
console.log(`\nWrote ${releases.length} releases to ${RELEASES_PATH}.`);

const existingTags = new Set(git(['tag', '--list', 'release/*']).split('\n').filter(Boolean));
const toTag = releases.filter((r) => !existingTags.has(`release/${r.id}`));
if (args.tag) {
	for (const r of toTag) git(['tag', `release/${r.id}`, r.commit!]);
	console.log(`Created ${toTag.length} local tags. Push them with: git push origin --tags`);
} else if (toTag.length) {
	console.log(`\n${toTag.length} releases have no tag. Re-run with --tag to create them locally.`);
}
