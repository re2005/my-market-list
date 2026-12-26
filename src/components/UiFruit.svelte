<script lang="ts">
	import { onMount } from 'svelte';
	import { cubicInOut, cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { currentList, list, lists, loading, loadingList, user } from '$lib/store';
	import { drawFruit, drawSlice, FRUITS, type Fruit } from '$lib/fruits';

	// Where the top of the fruit sits when there are no lists to sit below
	const HORIZON = 132;
	const ROLL_MS = 900;
	const CUT_MS = 700;

	// Stay blank until the open list is known, otherwise the first fruit rolls in and then away
	const fruit = $derived($loading ? null : ($currentList?.fruit ?? ($user ? null : FRUITS[0])));
	const count = $derived(Object.keys($list ?? {}).length);
	const isEmpty = $derived(!!$currentList && !$loadingList && count === 0);

	let canvas: HTMLCanvasElement;
	let frame = 0;
	let last = 0;

	let shown: Fruit | null = null;
	let leaving: { fruit: Fruit; cut: number } | null = null;
	let direction = 1;
	let rolled = 1; // 0 off screen, 1 in place
	let cut = 0; // 0 whole, 1 sliced open
	let spin = 0;
	let speed = 0;

	const step = (value: number, target: number, by: number) =>
		value < target ? Math.min(target, value + by) : Math.max(target, value - by);

	function draw(now: number) {
		frame = 0;
		const still = prefersReducedMotion.current;
		const elapsed = still ? 1e6 : Math.min(now - last, 100);
		last = now;

		rolled = step(rolled, 1, elapsed / ROLL_MS);
		if (rolled === 1) {
			leaving = null;
			cut = step(cut, isEmpty ? 1 : 0, elapsed / CUT_MS);
		}

		// A nudge makes the fruit rock and settle
		const seconds = Math.min(elapsed, 40) / 1000;
		speed += (-90 * spin - 7 * speed) * seconds;
		spin += speed * seconds;
		const rocking = !still && Math.abs(spin) + Math.abs(speed) > 0.0005;
		if (!rocking) spin = speed = 0;

		const ctx = canvas.getContext('2d')!;
		const { clientWidth: w, clientHeight: h } = canvas;
		const density = Math.min(devicePixelRatio, 2);
		if (canvas.width !== Math.round(w * density) || canvas.height !== Math.round(h * density)) {
			canvas.width = Math.round(w * density);
			canvas.height = Math.round(h * density);
		}
		ctx.setTransform(density, 0, 0, density, 0, 0);
		ctx.clearRect(0, 0, w, h);

		// Scrolling first lifts the fruit until it fills the screen, then rolls it, at the exact
		// speed of the page, so the labels look stuck to the skin.
		const r = Math.max(h * 0.62, Math.min(w, 760) * 0.5);
		const scroll = Math.max(0, scrollY);
		const nav = document.getElementById('lists')?.getBoundingClientRect();
		const horizon = nav ? nav.bottom + scrollY + 4 : HORIZON;
		const lifted = Math.min(scroll, Math.max(0, horizon + r - h / 2));
		const y = horizon + r - lifted;
		const roll = (scroll - lifted) / r;

		const travel = w / 2 + r;
		const eased = leaving ? cubicInOut(rolled) : cubicOut(rolled);
		const paint = (which: Fruit, offset: number, sliced: number) => {
			const pose = { x: w / 2 + offset, y, r, roll, spin: spin + offset / r };
			if (sliced < 1) drawFruit(ctx, which, pose);
			if (sliced === 0) return;
			// The knife comes down at a slant and leaves the cut face behind it
			const edge = y - r * 1.4 + cubicInOut(sliced) * r * 2.8;
			ctx.save();
			ctx.beginPath();
			ctx.moveTo(-w, edge + r * 0.3);
			ctx.lineTo(w * 2, edge - r * 0.3);
			ctx.lineTo(w * 2, -h);
			ctx.lineTo(-w, -h);
			ctx.clip();
			drawSlice(ctx, which, pose);
			ctx.restore();
		};
		if (leaving) paint(leaving.fruit, direction * eased * travel, leaving.cut);
		if (shown) paint(shown, -direction * (1 - eased) * travel, cut);

		if (rolled < 1 || rocking || cut !== (isEmpty ? 1 : 0)) wake();
	}

	function wake() {
		if (frame || !canvas) return;
		if (performance.now() - last > 100) last = performance.now();
		frame = requestAnimationFrame(draw);
	}

	$effect(() => {
		const next = fruit;
		if (!next) {
			shown = leaving = null;
			wake();
			return;
		}
		if (next !== shown) {
			if (shown) leaving = { fruit: shown, cut };
			direction = shown && FRUITS.indexOf(next) > FRUITS.indexOf(shown) ? -1 : 1;
			shown = next;
			rolled = cut = 0;
		}
		document.documentElement.style.setProperty('--sky', next.sky);
		document.documentElement.style.setProperty('--sky-ink', next.ink);
		wake();
	});

	let before = 0;
	$effect(() => {
		if (count !== before) speed += count > before ? 0.55 : -0.35;
		before = count;
		wake();
	});

	$effect(() => {
		void [isEmpty, $lists];
		wake();
	});

	onMount(() => {
		const observer = new ResizeObserver(wake);
		observer.observe(canvas);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	});
</script>

<svelte:head>
	<meta name="theme-color" content={fruit?.sky ?? '#bfe3ff'} />
</svelte:head>
<svelte:window onscroll={wake} />

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
	canvas {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100lvh;
		pointer-events: none;
	}
</style>
