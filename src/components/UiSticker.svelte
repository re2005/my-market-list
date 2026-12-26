<script lang="ts">
	import { imageUrl } from '$lib/drawing';
	import { PEEL_ANGLE, peelReach, stickerFor } from '$lib/sticker';

	let { name, drawing }: { name: string; drawing?: Promise<string | null> } = $props();

	const sticker = $derived(stickerFor(name));
	const edge = $derived(sticker.shape === 'scallop' ? 'scalloped' : '');
	let width = $state(0);
	let height = $state(0);
	// Until it is measured the sticker lies flat
	const reach = $derived(width ? peelReach(sticker.shape, width, height) : 0);
</script>

<!--
	The sticker sits in a frame turned by PEEL_ANGLE. There the fold is a straight horizontal line:
	above it you see the front, and what was below it is mirrored back over the front as bare paper.
	A parent drives it with --gone (0 flat, 1 peeled off) and --slap (1 in the air, 0 stuck down).
-->
<span
	class="sticker {sticker.shape} {sticker.face} {sticker.print}"
	bind:offsetWidth={width}
	bind:offsetHeight={height}
	style:--bg={sticker.bg}
	style:--fg={sticker.ink}
	style:--accent={sticker.accent}
	style:--size={sticker.size}
	style:--tilt="{sticker.tilt}deg"
	style:--turn="{PEEL_ANGLE}deg"
	style:--reach={reach ? `${reach}px` : null}
	style:--rest={reach ? sticker.corner / reach : 0}
>
	<span class="turn front">
		<span class="unturn die {edge}">
			<span class="face">
				{#await drawing}
					{#if drawing}<span class="drawing pending"></span>{/if}
				{:then svg}
					{#if svg}<img class="drawing" src={imageUrl(svg)} alt="" />{/if}
				{/await}
				<span class="name">{name}</span>
			</span>
		</span>
	</span>
	<span class="lift" aria-hidden="true">
		<span class="turn flap"><span class="unturn die {edge}"></span></span>
	</span>
</span>

<style>
	.sticker {
		--ear: var(--rest);
		--peel: calc(var(--ear) + (1 - var(--ear)) * var(--gone, 0));
		--fold: calc(var(--reach, 999px) * (1 - 2 * var(--peel)));
		position: relative;
		display: inline-block;
		max-width: 100%;
		font-size: max(0.875rem, 1em * var(--size));
		line-height: 1.05;
		text-align: center;
		transform: rotate(var(--tilt)) scale(calc(1 + 0.9 * var(--slap, 0)));
		filter: drop-shadow(
			0 calc(1.5px + 26px * var(--slap, 0)) calc(1.5px + 12px * var(--slap, 0)) rgb(20 10 40 / 0.4)
		);
		transition: --ear 0.25s ease-out;
	}

	:global(button:focus-visible > .sticker) {
		--ear: calc(var(--rest) * 1.5);
	}
	/* Touch screens keep :hover after a tap, which would leave a corner up */
	@media (hover: hover) {
		:global(button:hover > .sticker) {
			--ear: calc(var(--rest) * 1.5);
		}
	}

	/* The turned frames reach far outside the sticker, so only the sticker itself may catch taps.
	   Otherwise a tap could remove its neighbour. */
	.turn {
		display: block;
		pointer-events: none;
		transform: rotate(calc(var(--turn) * -1));
	}
	.unturn {
		display: block;
		transform: rotate(var(--turn));
	}
	.front {
		clip-path: inset(-999px -999px calc(50% - var(--fold)) -999px);
	}
	.front .die {
		pointer-events: auto;
	}
	.lift {
		position: absolute;
		inset: 0;
		filter: drop-shadow(-1px -1px 2px rgb(20 10 40 / 0.45));
	}
	.flap {
		position: absolute;
		inset: 0;
		transform: rotate(calc(var(--turn) * -1)) translateY(calc(2 * var(--fold))) scaleY(-1);
		clip-path: inset(calc(50% + var(--fold)) -999px -999px -999px);
	}

	.die {
		padding: 0.16em;
		border-radius: var(--radius);
	}
	.die:not(.scalloped) {
		background: #fff;
	}
	.flap .die {
		height: 100%;
		filter: brightness(0.93);
	}
	.face {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.2em;
		height: 100%;
		padding: var(--pad);
		overflow: hidden;
		border-radius: var(--radius);
		color: var(--fg);
		background: var(--bg);
	}
	/* On white paper, so a red strawberry also shows on a red sticker. Taller than the lettering
	   without making the sticker taller. */
	.drawing {
		flex: none;
		width: 1.65em;
		height: 1.65em;
		margin-block: -0.4em;
		margin-left: -0.55em;
		padding: 0.12em;
		border-radius: 50%;
		background: #fff;
	}
	.drawing + .name {
		text-align: left;
	}
	.pending {
		animation: pending 1s ease-in-out infinite alternate;
	}
	@keyframes pending {
		to {
			opacity: 0.45;
		}
	}
	.name {
		min-width: 0;
		text-wrap: balance;
		overflow-wrap: anywhere;
	}

	/* Shapes */
	.circle {
		--radius: 50%;
		--pad: 0.2em 0.52em;
	}
	.circle .front .die {
		display: grid;
		aspect-ratio: 1;
	}
	.circle .face {
		flex-direction: column;
		gap: 0;
	}
	.circle .drawing {
		width: 1.5em;
		height: 1.5em;
		margin: -0.45em 0 0;
	}
	.oval {
		--radius: 50%;
		--pad: 0.5em 0.85em;
	}
	.oval .drawing {
		margin-left: -0.25em;
	}
	.pill {
		--radius: 999px;
		--pad: 0.42em 0.75em;
	}
	.leaf {
		--radius: 1.7em 0.35em 1.7em 0.35em;
		--pad: 0.44em 0.7em;
	}
	.arch {
		--radius: 999px 999px 0.5em 0.5em;
		--pad: 0.62em 0.9em 0.32em;
	}
	.block {
		--radius: 0.5em;
		--pad: 0.42em max(0.6em, 13px);
	}
	.scallop {
		--radius: 0.4em;
		--pad: 0.36em max(0.5em, 11px);
	}
	.scallop .die {
		--bite: 0.5em;
		padding: 0;
		border-radius: 0;
	}

	/* Lettering */
	.wide {
		font-family: 'Anybody', sans-serif;
		font-stretch: 125%;
		font-weight: 900;
	}
	/* A wide word would make a circle twice as tall as its row */
	.circle.wide {
		font-stretch: 100%;
	}
	.narrow {
		font-family: 'Anybody', sans-serif;
		font-stretch: 75%;
		font-weight: 800;
	}
	.roman {
		font-weight: 900;
	}
	.italic {
		font-weight: 900;
		font-style: italic;
	}

	/* Print */
	.face::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
	}
	.burst .face::before {
		background: repeating-conic-gradient(var(--accent) 0 9deg, #0000 9deg 18deg);
		opacity: 0.16;
	}
	.keyline .face::before {
		inset: 0.13em;
		border: 0.08em solid var(--accent);
		border-radius: var(--radius);
	}
	.stripes .face::before {
		background: linear-gradient(
			var(--accent) 0 0.22em,
			#0000 0 0.32em,
			#0000 calc(100% - 0.32em),
			var(--accent) 0
		);
	}
	.dots .face::before {
		background: radial-gradient(circle, var(--accent) 28%, #0000 32%) 0 0 / 0.42em 0.42em;
		mask: linear-gradient(#000, #0000 30% 70%, #000);
		opacity: 0.75;
	}
</style>
