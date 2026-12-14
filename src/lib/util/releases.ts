// Fingerprinting and diffing of the JSON-stat cube for the release log (src/lib/data/releases.json).
// Shared by scripts/release-*.ts and the unit tests - see scripts/managing-updates.md for the process.
import { createHash } from 'node:crypto';

export const CHANGE_TYPES = [
	'added',
	'removed',
	'new-period',
	'revised',
	'geography',
	'metadata'
] as const;
export type ChangeType = (typeof CHANGE_TYPES)[number];

export interface ReleaseItem {
	slug: string;
	changes: ChangeType[];
	period?: string;
	previousSlug?: string;
	note?: string | null;
}

export interface Release {
	id: string;
	date: string;
	dataHash: string;
	dataCommit: string | null;
	commit?: string;
	backfilled?: boolean;
	summary: string | null;
	items: ReleaseItem[];
}

export interface ReleaseLog {
	releases: Release[];
}

export interface Fingerprint {
	values: string;
	periodDomain: string[];
	geography: string;
	metadata: string;
}

type Dataset = any;

const sha1 = (value: unknown) => createHash('sha1').update(JSON.stringify(value)).digest('hex');

// Strips ISO 8601 duration suffixes ("2023-01-01/P1Y" -> "2023-01-01"), so the June 2026
// period-format change isn't read as every indicator gaining a new period.
export const normalisePeriod = (period: string) => String(period).split('/')[0];

function categoryIds(index: string[] | Record<string, number>) {
	return Array.isArray(index)
		? index
		: Object.entries(index)
				.sort((a, b) => a[1] - b[1])
				.map((e) => e[0]);
}

export function fingerprintDataset(ds: Dataset): Fingerprint {
	const ext = ds.extension;
	const dims = Object.fromEntries(
		ds.id.map((key: string) => {
			const ids = categoryIds(ds.dimension[key].category.index);
			return [key, key === 'period' ? ids.map(normalisePeriod) : ids];
		})
	);
	const geo = ext.geography || {};
	// Source dates are excluded: they move with every data update, so would flag most
	// new-period/revised indicators as metadata changes too.
	const source = (ext.source || []).map(
		({ date: _date, ...rest }: Record<string, unknown>) => rest
	);
	return {
		values: sha1([ds.value, ds.status ?? null, dims]),
		periodDomain: (ext.periodDomain || []).map(normalisePeriod),
		geography: sha1([
			geo.year ?? null,
			[...(geo.levels || [])].sort(),
			[...(geo.types || [])].sort()
		]),
		metadata: sha1([
			ds.label,
			ext.subtitle ?? null,
			ext.description ?? null,
			ds.note ?? null,
			source,
			ext.unit ?? null,
			ext.subText ?? null,
			ext.experimentalStatistic ?? null
		])
	};
}

export function fingerprintCube(cube: Dataset) {
	const fingerprints = new Map<string, Fingerprint>();
	for (const ds of cube.link.item) fingerprints.set(ds.extension.slug, fingerprintDataset(ds));
	return fingerprints;
}

export function dataHash(fingerprints: Map<string, Fingerprint>) {
	return sha1([...fingerprints.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

// `renames` maps old slug -> new slug (from scripts/config/slug_changes.csv), so a renamed
// indicator is compared with its old self instead of appearing as removed + added.
export function diffFingerprints(
	prev: Map<string, Fingerprint>,
	cur: Map<string, Fingerprint>,
	renames: Map<string, string> = new Map()
): ReleaseItem[] {
	const newToOld = new Map<string, string>();
	for (const [oldSlug, newSlug] of renames) {
		if (prev.has(oldSlug) && !cur.has(oldSlug) && cur.has(newSlug) && !prev.has(newSlug))
			newToOld.set(newSlug, oldSlug);
	}

	const items: ReleaseItem[] = [];
	const matchedPrev = new Set<string>();

	for (const [slug, fp] of cur) {
		const prevSlug = prev.has(slug) ? slug : newToOld.get(slug);
		if (!prevSlug) {
			items.push({ slug, changes: ['added'] });
			continue;
		}
		matchedPrev.add(prevSlug);
		const old = prev.get(prevSlug)!;
		const changes: ChangeType[] = [];
		const item: ReleaseItem = { slug, changes };

		const [oldStart, oldEnd] = old.periodDomain;
		const [newStart, newEnd] = fp.periodDomain;
		if (newEnd && oldEnd && newEnd > oldEnd) {
			changes.push('new-period');
			item.period = newEnd;
		} else if (fp.values !== old.values || newStart !== oldStart || newEnd !== oldEnd) {
			changes.push('revised');
		}
		if (fp.geography !== old.geography) changes.push('geography');
		if (fp.metadata !== old.metadata) changes.push('metadata');

		if (changes.length) {
			if (prevSlug !== slug) item.previousSlug = prevSlug;
			items.push(item);
		}
	}

	for (const slug of prev.keys()) {
		if (!matchedPrev.has(slug)) items.push({ slug, changes: ['removed'] });
	}
	return items;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const RELEASE_ID = /^\d{4}-\d{2}-\d{2}(-\d+)?$/;

export function isIsoDate(value: string) {
	return ISO_DATE.test(value) && !Number.isNaN(Date.parse(value));
}

// Returns a list of problems with the release log (empty if valid).
export function validateReleaseLog(log: ReleaseLog): string[] {
	const errors: string[] = [];
	if (!Array.isArray(log?.releases)) return ['releases.json must have a "releases" array.'];
	const ids = new Set<string>();
	let prevDate: string | null = null;
	for (const r of log.releases) {
		const at = `release "${r.id}"`;
		if (!RELEASE_ID.test(r.id)) errors.push(`${at}: id must be YYYY-MM-DD or YYYY-MM-DD-n.`);
		if (ids.has(r.id)) errors.push(`${at}: duplicate id.`);
		ids.add(r.id);
		if (!isIsoDate(r.date)) errors.push(`${at}: date must be a valid YYYY-MM-DD date.`);
		if (prevDate && r.date > prevDate) errors.push(`${at}: releases must be newest first.`);
		prevDate = r.date;
		if (typeof r.dataHash !== 'string') errors.push(`${at}: missing dataHash.`);
		if (!Array.isArray(r.items) || !r.items.length) errors.push(`${at}: items must be non-empty.`);
		for (const item of r.items || []) {
			if (!item.slug) errors.push(`${at}: item missing slug.`);
			if (!item.changes?.length || item.changes.some((c) => !CHANGE_TYPES.includes(c)))
				errors.push(`${at}: item "${item.slug}" has missing or unknown change types.`);
		}
	}
	return errors;
}
