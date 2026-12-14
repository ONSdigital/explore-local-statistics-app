import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	dataHash,
	diffFingerprints,
	fingerprintCube,
	normalisePeriod,
	validateReleaseLog,
	type ReleaseLog
} from './releases';

function makeDataset(slug: string, opts: Record<string, unknown> = {}) {
	const periods = (opts.periods as string[]) ?? ['2023-01-01', '2024-01-01'];
	return {
		label: opts.label ?? slug,
		note: [],
		id: ['areacd', 'period', 'measure'],
		value: opts.value ?? periods.map((_, i) => i),
		dimension: {
			areacd: { category: { index: { E92000001: 0 } } },
			period: { category: { index: Object.fromEntries(periods.map((p, i) => [p, i])) } },
			measure: { category: { index: { value: 0 } } }
		},
		extension: {
			slug,
			subtitle: 'Subtitle',
			periodDomain: [periods[0], periods.at(-1)],
			source: [
				{ name: 'ONS', href: 'https://www.ons.gov.uk', date: opts.sourceDate ?? '2026-01-01' }
			],
			geography: { year: opts.geoYear ?? 2025, levels: ['ctry'], types: ['E92'] }
		}
	};
}

const fp = (...datasets: object[]) => fingerprintCube({ link: { item: datasets } });

describe('diffFingerprints', () => {
	it('detects added and removed indicators', () => {
		const items = diffFingerprints(fp(makeDataset('a')), fp(makeDataset('b')));
		expect(items).toEqual([
			{ slug: 'b', changes: ['added'] },
			{ slug: 'a', changes: ['removed'] }
		]);
	});

	it('detects a new period and records its end', () => {
		const next = makeDataset('a', { periods: ['2023-01-01', '2024-01-01', '2025-01-01'] });
		expect(diffFingerprints(fp(makeDataset('a')), fp(next))).toEqual([
			{ slug: 'a', changes: ['new-period'], period: '2025-01-01' }
		]);
	});

	it('detects revised values with no new period', () => {
		const next = makeDataset('a', { value: [9, 9] });
		expect(diffFingerprints(fp(makeDataset('a')), fp(next))[0].changes).toEqual(['revised']);
	});

	it('detects geography and metadata changes', () => {
		const next = makeDataset('a', { geoYear: 2026, label: 'New label' });
		expect(diffFingerprints(fp(makeDataset('a')), fp(next))[0].changes).toEqual([
			'geography',
			'metadata'
		]);
	});

	it('ignores source dates and the period format change', () => {
		const next = makeDataset('a', {
			periods: ['2023-01-01/P1Y', '2024-01-01/P1Y'],
			sourceDate: '2026-06-01'
		});
		expect(diffFingerprints(fp(makeDataset('a')), fp(next))).toEqual([]);
		expect(normalisePeriod('2023-01-01/P1Y')).toBe('2023-01-01');
	});

	it('follows renamed slugs', () => {
		const items = diffFingerprints(
			fp(makeDataset('old-slug', { label: 'Label' })),
			fp(makeDataset('new-slug', { label: 'Label', value: [5, 5] })),
			new Map([['old-slug', 'new-slug']])
		);
		expect(items).toEqual([{ slug: 'new-slug', changes: ['revised'], previousSlug: 'old-slug' }]);
	});

	it('gives the same data hash regardless of indicator order', () => {
		expect(dataHash(fp(makeDataset('a'), makeDataset('b')))).toBe(
			dataHash(fp(makeDataset('b'), makeDataset('a')))
		);
	});
});

describe('releases.json', () => {
	const log: ReleaseLog = JSON.parse(readFileSync('src/lib/data/releases.json', 'utf8'));

	it('is valid', () => {
		expect(validateReleaseLog(log)).toEqual([]);
	});

	it('only names indicators that exist or were removed', () => {
		const cube = JSON.parse(readFileSync('src/lib/data/json-stat-metadata.json', 'utf8'));
		const slugs = new Set(
			cube.link.item.map((ds: { extension: { slug: string } }) => ds.extension.slug)
		);
		const latest = log.releases[0];
		const unknown = latest.items.filter(
			(i) => !i.changes.includes('removed') && !slugs.has(i.slug)
		);
		expect(unknown).toEqual([]);
	});
});
