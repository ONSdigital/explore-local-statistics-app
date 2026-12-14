// Checks src/lib/data/releases.json is valid and that its latest release matches the built data.
// Fails if data changed without `npm run release:prepare`. Run before merging develop into main.
import { existsSync } from 'fs';
import { dataHash, fingerprintCube, validateReleaseLog } from '../src/lib/util/releases';
import { RELEASES_PATH, readCubeFile, readReleaseLog } from './util/releases';

if (!existsSync(RELEASES_PATH)) {
	console.error(`${RELEASES_PATH} not found.`);
	process.exit(1);
}

const log = readReleaseLog();
const errors = validateReleaseLog(log);
const latest = log.releases[0];
if (latest && latest.dataHash !== dataHash(fingerprintCube(readCubeFile())))
	errors.push(
		`The data has changed since release ${latest.id}. Run "npm run release:prepare -- --date YYYY-MM-DD".`
	);

if (errors.length) {
	for (const e of errors) console.error(e);
	process.exit(1);
}
console.log(
	`releases.json is valid and matches the data (latest release ${latest?.id ?? 'none'}).`
);
