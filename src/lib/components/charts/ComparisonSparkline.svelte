<script lang="ts">
	import { scaleLinear, scaleTime } from 'd3-scale';
	import { ONScolours } from '$lib/config';
	import { area, line as d3line, curveLinear } from 'd3-shape';
	import { extent } from 'd3-array';
	import ChangeboxArrow from '../visuals/ChangeboxArrow.svelte';
	import { Tooltip } from '@onsvisual/svelte-components';

	let {
		data,
		comparisonData,
		formatValue = (d) => d,
		formatPeriod = (d) => d,
		yDomain,
		xDomain,
		prefix,
		suffix,
		valuePeriod,
		allPeriods,
		isMobile,
		changeBoxWidth = 0,
		changeBoxContentWidth = $bindable()
	} = $props();

	// let combined = $derived([...data, ...comparisonData]); currently we are excluding the comparison area from the sparklin when y axis free, so not needed
	let yAxisFree = false;
	let height = 70;
	let padding = 12;

	let xScale = $derived(xDomain ? scaleTime().domain(xDomain).range([0, 100]) : null);
	let yScale = $derived(
		yAxisFree
			? scaleLinear()
					.domain(extent(data.flatMap((d) => [d.value, d.lci_95, d.uci_95])))
					.range([height - padding, padding])
			: yDomain
				? scaleLinear()
						.domain(yDomain)
						.range([height - padding, padding])
				: null
	);

	const hasValue = (d) => d != null && d.value != null;
	const hasCI = (d) => hasValue(d) && d.lci_95 != null && d.uci_95 != null;

	function fillSeries(rows, periods) {
		if (!rows?.length) return [];
		if (!periods?.length) return rows;

		const byTime = new Map(rows.map((r) => [r.period.getTime(), r]));
		return periods.map(
			(period) =>
				byTime.get(period.getTime()) ?? { period, value: null, lci_95: null, uci_95: null }
		);
	}

	function isolatedPoints(filled) {
		return filled.filter(
			(d, i) => hasValue(d) && !hasValue(filled[i - 1]) && !hasValue(filled[i + 1])
		);
	}

	let filledData = $derived(fillSeries(data, allPeriods));
	let filledComparison = $derived(fillSeries(comparisonData, allPeriods));

	let lineGen = $derived(
		d3line()
			.defined(hasValue)
			.x((d) => xScale(d.period))
			.y((d) => yScale(d.value))
			.curve(curveLinear)
	);

	let ciAreaGen = $derived(
		area()
			.defined(hasCI)
			.x((d) => xScale(d.period))
			.y0((d) => yScale(d.lci_95))
			.y1((d) => yScale(d.uci_95))
			.curve(curveLinear)
	);

	let diff = $derived(data[data.length - 1].value - data[0].value);
	$inspect(diff);
	let direction = $derived(
		data.length === 1 ? 'no time series' : diff === 0 ? 'no change' : diff < 0 ? 'lower' : 'higher'
	);
	let suffix2 = $derived(suffix === '%' ? ' pp' : suffix);

	let posColBox = '#B6E9FB';
	let negColBox = '#99b1bc';
	let posColText = '#106B8C';
	let negColText = '#00344D';

	let valuePeriodData = $derived(data.filter((d) => d.period.getTime() === valuePeriod.getTime()));

	let changeBoxBg = $derived(
		data.length === 1
			? 'transparent'
			: diff === 0
				? ONScolours.grey25
				: diff > 0
					? posColBox
					: negColBox
	);

	let changeBoxText = $derived(diff === 0 ? ONScolours.black : diff > 0 ? posColText : negColText);
	let showChangeText = $derived(
		!isMobile ? true : diff === 0 ? true : data.length === 1 ? true : false
	);

	//dealing with annoying small changes in the changebox
	let zero = $derived(formatValue(0));
	let smallest = $derived(zero.replace(/0$/, '1'));
	let formatted = $derived(formatValue(Math.abs(diff)));
	let displayValue = $derived(formatted === zero ? `< ${smallest}` : formatted);
</script>

{#snippet ribbon(rows, color = ONScolours.grey40, opacity = 0.7)}
	{#if rows?.some(hasCI)}
		<path d={ciAreaGen(rows)} fill={color} stroke="none" {opacity} style:pointer-events="none" />
		{#each isolatedPoints(rows) as d (d.period.getTime())}
			<line
				x1={xScale(d.period)}
				x2={xScale(d.period)}
				y1={yScale(d.lci_95)}
				y2={yScale(d.uci_95)}
				stroke-width={2.5}
				stroke={color}
				stroke-opacity={opacity}
			/>
		{/each}
	{/if}
{/snippet}
{#snippet line(rows, color, dash = 'none', strokewidth = 1.5)}
	{#if rows?.some(hasValue)}
		<path
			d={lineGen(rows)}
			stroke={color}
			stroke-width={strokewidth}
			fill="none"
			stroke-dasharray={dash}
			stroke-linejoin="round"
		/>
		{#each isolatedPoints(rows) as d (d.period.getTime())}
			<circle
				cx={xScale(d.period)}
				cy={yScale(d.value)}
				r={2.5}
				fill={color}
				stroke={ONScolours.white}
			/>
		{/each}
	{/if}
{/snippet}
<!-- if wanting to fill in the gaps with a dashed line? -->
{#snippet linedash(rows, color, dash, strokewidth)}
	{#if rows?.length}
		<polyline
			points={rows.map((d) => [xScale(d.period), yScale(d.value)].join(',')).join(' ')}
			stroke={color}
			stroke-width={strokewidth}
			fill="none"
			stroke-dasharray={dash}
			stroke-linejoin="round"
		/>
	{/if}
{/snippet}
<div
	class="sparkline-individual"
	style:padding-left="0px"
	style:padding-top="0px"
	style:padding-bottom="0px"
	style:padding-right="0px"
>
	{#if data.length > 1}
		<!-- move if statement to within svg if want to preserve the sparkline spacing??? -->
		<svg viewBox="0 0 100 70" class="sparkline-svg" style:height="70px" overflow="visible">
			<line
				x1={xScale(valuePeriod)}
				x2={xScale(valuePeriod)}
				y1="5"
				y2="80"
				stroke={ONScolours.grey15}
				stroke-width="1.5"
				stroke-dasharray="4"
			>
			</line>
			<!-- hide comparison line from sparkline now yDomain scales. 
			 !!!!! If turning back on, need to fix issue where comparisonline not tethered correctly to area -->
			<!-- {#if filledComparison?.length && !yAxisFree}
				{@render ribbon(filledComparison, ONScolours.grey60, 0.3)}
				{@render linedash(comparisonData, ONScolours.grey60, 3, 1)}
				{@render line(filledComparison, ONScolours.grey60, 'none', 1)}
			{/if} -->
			{#if data?.length}
				{@render ribbon(filledData, ONScolours.oceanBlue, 0.35)}
				{@render linedash(data, ONScolours.oceanBlue, 3, 1)}
				{@render line(filledData, ONScolours.oceanBlue, 'none', 2)}
				{#if valuePeriodData.length}
					<circle
						cx={xScale(valuePeriodData[0]?.period)}
						cy={yScale(valuePeriodData[0]?.value)}
						r="4"
						fill={ONScolours.oceanBlue}
						stroke="white"
					>
					</circle>
				{/if}
			{/if}
		</svg>
	{/if}
	<Tooltip
		cls="change-box-tooltip"
		position="top"
		text="{formatPeriod(data[0].period)} to {formatPeriod(data[data.length - 1].period)}"
		zIndex="1000"
	>
		<div class="change-box" style:background-color={changeBoxBg} style:color={changeBoxText}>
			<div
				class="change-text"
				style:width={changeBoxWidth ? `${changeBoxWidth}px` : 'max-content'}
				// only centre the 'no change' text
				// style:justify-content={diff === 0 && showChangeText ? 'center' : 'start'}
				style:justify-content="center"
			>
				<span class="change-content" bind:clientWidth={changeBoxContentWidth}>
					{#if diff !== 0}
						<!-- {#if formatted !== zero} -->
						<ChangeboxArrow direction={diff > 0 ? 'up' : 'down'} />
						<!-- {/if} -->
						<strong>{prefix}{displayValue}{suffix2}</strong>
					{/if}
					{#if showChangeText}
						{direction}
					{/if}
				</span>
			</div>
		</div>
	</Tooltip>
</div>

<style>
	:global(body .tooltip[role='tooltip']) {
		background: var(--ons-color-grey-75) !important;
		z-index: 1000 !important;
	}
	.sparkline-individual {
		display: flex;
		align-items: center;
		height: 70px;
		width: 100%;
	}
	.sparkline-svg {
		min-width: 0;
		display: block;
		width: auto;
	}
	.change-box {
		flex: 0 0 auto;
		margin-left: 12px;
		/* 20px to match column gap, plus 6 to match the diamond padding around the pointrange (used to be 26px) */
		padding: 5px;
		border-radius: 7px;
	}

	.change-text {
		display: flex;
		align-items: center;
		/* justify-content: center; */
		box-sizing: border-box;
		gap: 0.2em;
		font-size: 16px;
	}
	.change-content {
		display: inline-flex;
		align-items: center;
		gap: 0.2em;
		white-space: nowrap;
	}
	@media (max-width: 600px) {
		.change-text {
			margin-right: 5px;
		}
	}
</style>
