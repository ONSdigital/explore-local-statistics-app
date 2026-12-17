<script lang="ts">
	// @ts-nocheck
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		PhaseBanner,
		Hero,
		Header,
		Breadcrumb,
		Select,
		Section,
		NavSections,
		NavSection,
		Footer
	} from '@onsvisual/svelte-components';
	import { capitalise } from '@onsvisual/robo-utils';
	import IndicatorSearch from '$lib/components/nav/IndicatorSearch.svelte';

	let { data } = $props();
</script>

<Hero
	width="wider"
	title="Local indicators"
	cls="titleblock-transparent"
	background="var(--ons-color-banner-bg)"
>
	<p class="ons-hero__text">
		Explore our {data.summaryStats.univariateCount} local indicators by topic, including
		<a href="#population">population</a>, <a href="#economy">economy</a> and
		<a href="#environment">environment</a>, or select an indicator from the dropdown below.
	</p>
	<IndicatorSearch
		cls="ons-u-mb-2xl"
		indicators={data.taxonomyFlat.data}
		onSelect={(ind) => goto(resolve(`/indicators/${ind.slug}`))}
	/>
</Hero>
<!-- too much space between hero and sections -->

{#snippet indicator(ind)}
	<p>
		<a href={resolve(`/indicators/${ind.slug}`)}>{ind.label}</a><br />
		{ind.description}
	</p>
{/snippet}

<NavSections width="wider" cls="nav-sections" marginTop>
	{#each data.taxonomy.data as theme}
		<NavSection title={theme.label} id={theme.slug}>
			{#each theme.children as child}
				{#if child.description}
					{@render indicator(child)}
				{:else}
					<h3>{child.label}</h3>
					{#each child.children as ind}
						{@render indicator(ind)}
					{/each}
				{/if}
			{/each}
			<!-- <div class="horizontal-divider"></div> -->
		</NavSection>
	{/each}
</NavSections>

<style>
	/* .horizontal-divider {
    border-bottom: 1px solid var(--ons-color-grey-15);
  } */
	.sticky {
		position: -webkit-sticky; /* For Safari */
		position: sticky;
		top: 0; /* Value that defines the threshold at which the element becomes sticky */
	}
	:global(.nav-sections section + section) {
		border-top: 1px solid #ddd;
		margin-top: 1.5em;
		padding-top: 1em;
		max-width: 768px;
	}
	:global(.ons-nav-sections-toc) {
		max-width: 350px;
	}
</style>
