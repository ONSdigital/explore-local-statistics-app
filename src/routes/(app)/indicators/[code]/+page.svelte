<script lang="ts">
	import MarkdownIt from 'markdown-it';
	import { resolve } from '$app/paths';
	import {
		Hero,
		NavSections,
		NavSection,
		Notice,
		Icon,
		Details
	} from '@onsvisual/svelte-components';
	import { capitalise } from '@onsvisual/robo-utils';
	import { makePeriodFormatter, downloadEvent } from '$lib/utils';
	import { getChartTypesForIndicator } from '$lib/components/charts/chartHelpers';
	import AreasLegend from '$lib/components/modals/AreasLegend.svelte';
	import AreasModal from '$lib/components/modals/AreasModal.svelte';
	import OptionsModal from '$lib/components/modals/OptionsModal.svelte';
	import IndicatorChart from '$lib/components/charts/IndicatorChart.svelte';
	import IndicatorSearch from '$lib/components/nav/IndicatorSearch.svelte';

	let { data } = $props();

	let formatPeriod = $derived(makePeriodFormatter(data.indicator.periodFormat));

	let charts = $derived(getChartTypesForIndicator(data.indicator));

	function arrayJoin(arr, separators = [', ', ' and ']) {
		if (arr.length < 2) return arr.join(separators[0]);
		return arr.slice(0, -1).join(separators[0]) + separators[1] + arr.slice(-1);
	}

	const parseDate = (str) => {
		const intlString = str.split('/').reverse().join('-') + 'T12:00';
		const date = new Date(intlString);
		return date.toLocaleString('en-GB', {
			year: 'numeric',
			month: 'long',
			day: '2-digit'
		});
	};

	let pageState = $state({
		selectedAreas: data.initialArea ? [data.initialArea] : [],
		selectedGeoLevel: data.geoLevels.find((g) => g.id === data.indicator.geography.initialLevel),
		selectedPeriodRange: [data.periods[0], data.periods[data.periods.length - 1]],
		showConfidenceIntervals: false,
		formatPeriod: () => formatPeriod
	});

	let caveats = $derived(new MarkdownIt().render(data.indicator.caveats[0]));
</script>

<Hero
	title={data.indicator.label}
	cls="indicator-hero"
	width="wider"
	titleBadge={{
		label: data.indicator.experimentalStatistic
			? 'Official statistics in development'
			: capitalise(data.indicator.topic),
		ariaLabel: `Topic: ${capitalise(data.indicator.topic)}`,
		color: '#003c57'
	}}
	background="var(--ons-color-banner-bg)"
>
	<p class="ons-hero__text">
		{data.indicator.description}
	</p>
	<p class="ons-u-mb-no">
		{#if data.indicator.source.length === 1}
			<strong>Data source:</strong>
		{:else}
			<strong>Data sources:</strong><br />
		{/if}
		{#each data.indicator.source as s}
			<span>
				<a href={s.href} target="_blank"
					>{s.name}<span class="ons-u-vh"> (opens in a new tab)</span></a
				><span class="inline-icon ons-u-ml-3xs ons-u-mr-3xs"><Icon type="external" /></span>
				published {parseDate(s.date)}
			</span><br />
		{/each}
	</p>
	<div style:margin="40px 0 -36px" style:z-index={1}>
		<Details title="Find another indicator">
			<IndicatorSearch
				indicators={data.taxonomyFlat.data}
				onSelect={(ind) => (window.location.href = resolve(`/indicators/${ind.slug}`))}
			/>
		</Details>
	</div>
</Hero>

<NavSections width="wider" cls="wider-nav-sections" marginTop>
	{#if data.indicator.confidenceIntervals}
		<Notice cls="ons-u-mb-xs">
			You can switch on an upper and lower range for each estimate, also known as <a
				href="https://www.ons.gov.uk/methodology/methodologytopicsandstatisticalconcepts/uncertaintyandhowwemeasureit#confidence-interval"
				target="_blank"
				>confidence intervals (CIs)<span class="ons-u-vh"> (opens in a new tab)</span>
			</a><span class="inline-icon ons-u-ml-2xs"><Icon type="external" /></span>, on the charts for
			this indicator in “Chart options”. Consider this uncertainty when comparing between areas or
			over time.
		</Notice>
	{/if}
	<div class="indicators-nav-sections">
		<div class="legend-sticky">
			<AreasLegend selectedAreas={pageState.selectedAreas} />
			<div class="legend-modals">
				<AreasModal mode="indicator" {data} bind:pageState />
				<OptionsModal
					mode="indicator"
					{data}
					hasIntervals={data.indicator.confidenceIntervals}
					bind:pageState
				/>
			</div>
		</div>
		{#each charts as chart}
			<NavSection title={chart.label}>
				<IndicatorChart
					chartType={chart.key}
					indicator={data.indicator.slug}
					metadata={data.indicator}
					timeRange={pageState.selectedPeriodRange}
					selected={pageState.selectedAreas}
					geoLevel={pageState.selectedGeoLevel}
					showIntervals={pageState.showConfidenceIntervals}
				/>
			</NavSection>
		{/each}
	</div>
	{#if data.indicator.caveats.length > 0}
		<NavSection cls="reduced-width" title="About these estimates">
			<p>{@html caveats}</p>
		</NavSection>
	{/if}
	<NavSection cls="reduced-width" title="Get the data">
		<p>
			You can download this dataset in an <a
				href={resolve(`/api/v1/data/${data.indicator.slug}.xlsx?time=all`)}
				download={`${data.indicator.slug}.xlsx`}
				aria-label="Download {data.indicator.label} data as an XLSX file"
				onclick={() =>
					downloadEvent(
						'xlsx',
						resolve(`/api/v1/data/${data.indicator.slug}.xlsx?time=all`),
						data.indicator
					)}>XLSX</a
			>,
			<a
				href={resolve(`/api/v1/data/${data.indicator.slug}.csv?time=all`)}
				download={`${data.indicator.slug}.csv`}
				aria-label="Download {data.indicator.label} data as a CSV file"
				onclick={() =>
					downloadEvent('csv', `/api/v1/data/${data.indicator.slug}.csv?time=all`, data.indicator)}
				>CSV</a
			>
			or
			<a
				href={resolve(`/api/v1/data/${data.indicator.slug}.csvw?time=all`)}
				download={`${data.indicator.slug}.csv-metadata.json`}
				aria-label="Download {data.indicator.label} metadata as an CSVW file"
				onclick={() =>
					downloadEvent(
						'csvw',
						`/api/v1/data/${data.indicator.slug}.csvw?time=all`,
						data.indicator
					)}>CSVW</a
			>
			format, or download all available datasets in an
			<a
				href={resolve(`/files/all-datasets.xlsx`)}
				download="all-datasets.xlsx"
				aria-label="Download all datasets as an XLSX file"
				onclick={() => downloadEvent('xlsx', `/files/all-datasets.xlsx`)}>XLSX</a
			>
			or
			<a
				href={resolve(`/files/json-stat.json`)}
				download="all-datasets.json"
				aria-label="Download all datasets as a JSON-Stat file"
				onclick={() => downloadEvent('json', `/files/json-stat.json`)}>JSON-Stat</a
			> format.
		</p>
		<p>
			The original source data for this indicator can be found on the following
			{data.indicator.source.length > 1 ? 'pages' : 'page'}:
			{#each data.indicator.source as s, i}
				<a href={s.href} target="_blank"
					>{s.name}<span class="ons-u-vh"> (opens in a new tab)</span></a
				><span class="inline-icon ons-u-ml-3xs"><Icon type="external" /></span>{i ===
				data.indicator.source.length - 1
					? '.'
					: i === data.indicator.source.length - 2
						? ' and '
						: ', '}
			{/each}
		</p>
		<p>
			Information on the strengths and limitations of the Explore Local Statistics service and
			methods used is available in the
			<a
				href="https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandwellbeing/methodologies/explorelocalstatisticsserviceqmi"
				>quality and methodology information (QMI) report</a
			>.
		</p>
	</NavSection>
	<NavSection cls="reduced-width" title="Other indicators">
		<p>
			{data.indicator.label} is one of
			<strong>{data.summaryStats.univariateCount} local indicators</strong>
			on the
			<a href={resolve('/')}>Explore local statistics</a>
			service. See the
			<a href={resolve('/indicators')}>full list of local indicators</a>.
		</p>
	</NavSection>
</NavSections>

<style>
	:global(.indicator-hero) {
		position: relative;
		z-index: 10;
	}
	:global(.ons-nav-sections-toc) {
		max-width: 350px;
	}
	:global(.reduced-width) {
		max-width: 768px;
	}
</style>
