<script lang="ts">
	// @ts-nocheck
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { makeCanonicalSlug } from '$lib/api/geo/helpers/areaSlugUtils';
	import { downloadEvent, areaSelectEvent } from '$lib/utils';
	import {
		Breadcrumb,
		Hero,
		Section,
		Divider,
		List,
		Li,
		Grid,
		Card,
		Button,
		Header,
		PhaseBanner,
		Icon,
		Select,
		Footer
	} from '@onsvisual/svelte-components';
	import AreaSearch from '$lib/components/nav/AreaSearch.svelte';
	import UKMap from '$lib/components/visuals/UKMap.svelte';

	let { data } = $props();

	function handleSelect(area, interactionType, interactionValue) {
		const isPostcode = area.type === 'postcode';
		const url = isPostcode ? `/areas/search?q=${area.areacd}` : `/areas/${makeCanonicalSlug(area)}`;
		areaSelectEvent(area, interactionType, interactionValue);
		goto(resolve(url));
	}
</script>

<Hero
	// width={'wider'}
	title="Explore local statistics"
	background="var(--ons-color-branded-tint)"
	height={230}
>
	<UKMap />
	<p class="ons-hero__text">
		Find, compare and visualise statistics about places in the United Kingdom.
	</p>
</Hero>

<Grid marginTop id="nav-cards" colWidth="medium">
	<Card title="Find an area" mode="featured">
		<label for="search" style:display="block" style:margin-bottom="28px"
			>Search for a postcode, local authority, region, parliamentary constituency or other named
			area.</label
		>
		<AreaSearch
			id="search"
			onSelect={(area) => handleSelect(area, 'search-select', 'area search select')}
		/>
	</Card>

	<Card title="Local indicators" mode="featured">
		<p style:margin-bottom="28px">
			Explore {data.summaryStats.univariateCount} indicators, including
			<a href={resolve(`/indicators/gross-disposable-household-income-per-head`)} class="no-wrap"
				>household income</a
			>,
			<a href={resolve(`/indicators/further-education-skills-participation`)}
				>further education participation</a
			>
			and
			<a href={resolve(`/indicators/wellbeing-satisfaction`)}>life satisfaction</a>.
		</p>
		<Button icon="arrow" iconPosition="after" href={resolve(`/indicators`)} small
			>Explore indicators</Button
		>
	</Card>

	<Card title="Compare areas" mode="featured">
		<label for="search" style:display="block" style:margin-bottom="28px"
			>Select your own custom group of areas and compare them for any indicator.</label
		>
		<Button icon="arrow" iconPosition="after" href={resolve(`/pagebuilder`)} small
			>Select areas</Button
		>
	</Card>
</Grid>

<Section>
	<p>
		You can also start your search from
		<a href={resolve(`/areas/E92000001-england`)}>England</a>,
		<a href={resolve(`/areas/W92000004-wales`)}>Wales</a>,
		<a href={resolve(`/areas/S92000003-scotland`)}>Scotland</a>
		or
		<a href={resolve(`/areas/N92000002-northern-ireland`)}>Northern Ireland</a>.
	</p>
</Section>

<Divider hr="full" />

<Section title="Other sources of local statistics">
	<p>
		Wales, Scotland and Northern Ireland also have their own producers of official statistics (links
		open in a new tab).
	</p>

	<List mode="dash">
		<Li>
			<a href="https://stats.gov.wales" target="_blank" rel="noreferrer">
				StatsWales<span class="ons-u-vh"> (opens in a new tab)</span>
			</a><span class="inline-icon ons-u-ml-2xs"><Icon type="external" /></span>
		</Li>
		<Li>
			<a href="https://statistics.gov.scot/home" target="_blank" rel="noreferrer">
				Statistics.gov.scot<span class="ons-u-vh"> (opens in a new tab)</span>
			</a><span class="inline-icon ons-u-ml-2xs"><Icon type="external" /></span>
		</Li>
		<Li>
			<a href="https://data.nisra.gov.uk/" target="_blank" rel="noreferrer">
				Northern Ireland Statistics and Research Agency<span class="ons-u-vh">
					(opens in a new tab)</span
				>
			</a><span class="inline-icon ons-u-ml-2xs"><Icon type="external" /></span>
		</Li>
	</List>
</Section>
<Section title="Get the data">
	<p>
		You can download all of the data available on the Explore Local Statistics service in an
		<a
			href={resolve('/files/all-datasets.xlsx')}
			download="all-datasets.xlsx"
			aria-label="Download all datasets as an XLSX file"
			onclick={() => downloadEvent('xlsx', '/files/all-datasets.xlsx')}>XLSX</a
		>,
		<a
			href={resolve('/files/all-datasets.csv')}
			download="all-datasets.csv"
			aria-label="Download all datasets as a CSV file"
			onclick={() => downloadEvent('csv', '/files/all-datasets.csv')}>CSV</a
		>,
		<a
			href={resolve('/files/all-datasets.csv-metadata.json')}
			download="all-datasets.csv-metadata.json"
			aria-label="Download metadata for all datasets as a CSVW file"
			onclick={() => downloadEvent('csvw', '/files/all-datasets.csv-metadata.json')}>CSVW</a
		>
		or
		<a
			href={resolve('/files/json-stat.json')}
			download="all-datasets.json"
			aria-label="Download all datasets as a JSON-Stat file"
			onclick={() => downloadEvent('json', '/files/json-stat.json')}>JSON-Stat</a
		> format.
	</p>
	<p>
		Information on the strengths and limitations of the Explore Local Statistics service and methods
		used is available in the
		<a
			href="https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandwellbeing/methodologies/explorelocalstatisticsserviceqmi"
			>quality and methodology information (QMI) report</a
		>.
	</p>
</Section>
<Section title="About these pages">
	<p>These pages are part of the Explore Subnational Statistics (ESS) service.</p>

	<p>
		The vision for the ESS service was launched in the <a
			href="https://analysisfunction.civilservice.gov.uk/policy-store/gss-subnational-data-strategy/"
			>Government Statistical Service (GSS) subnational data strategy<span class="ons-u-vh">
				(opens in a new tab)</span
			></a
		><span class="inline-icon ons-u-ml-2xs"><Icon type="external" /></span>, which provides a
		framework to guide the GSS in producing and disseminating subnational statistics in a more
		timely, granular and harmonised way.
	</p>
	<p>
		The ESS service aims to provide one place for users to find, visualise, compare and download
		subnational statistics by standardised geographies and customer-defined areas.
	</p>
	<p>
		We value your feedback on these statistics. If you would like to get in touch, please email <a
			href="mailto:explore.local.statistics@ons.gov.uk">explore.local.statistics@ons.gov.uk</a
		>.
	</p>
</Section>

<style>
	.no-wrap {
		white-space: nowrap;
	}
	:global(#nav-cards .ons-card) {
		display: flex;
		flex-direction: column;
	}
	:global(#nav-cards .ons-card > .ons-btn),
	:global(#nav-cards .ons-card > .search-form) {
		margin-top: auto;
	}
	:global(#nav-cards .ons-card > .ons-btn) {
		align-self: flex-start;
	}
	:global(#nav-cards .ons-btn__inner) {
		height: 40px;
	}
</style>
