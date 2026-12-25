// Every list is a fruit. The skin is a set of polygons on a unit sphere, so it can really roll.

type Vec = [number, number, number];
type Layer = { color: string; shapes: Vec[][]; onTop?: boolean };

export type Fruit = {
	name: string;
	sky: string;
	ink: string;
	light: string;
	skin: string;
	shade: string;
	flesh: string;
	fleshEdge: string;
	pith: string;
	slice: 'citrus' | 'melon' | 'berry' | 'stone';
	layers: () => Layer[];
};

const TAU = Math.PI * 2;
// Leans the crown towards the viewer so it shows above the list.
const LEAN = 0.32;
// Marks have at most this many corners; crowns and stripes have far more.
const MARK_SIDES = 20;
const MARGIN = 40;
const CROWN: Vec = [0, -1, 0];

const noise = (n: number) => {
	const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
	return s - Math.floor(s);
};
const smoothNoise = (n: number) => {
	const at = Math.floor(n);
	const mix = (1 - Math.cos((n - at) * Math.PI)) / 2;
	return noise(at) * (1 - mix) + noise(at + 1) * mix;
};
const normalize = ([x, y, z]: Vec): Vec => {
	const length = Math.hypot(x, y, z) || 1;
	return [x / length, y / length, z / length];
};

function scatter(count: number, jitter: number): Vec[] {
	const wobble = jitter / Math.sqrt(count);
	return Array.from({ length: count }, (_, i) => {
		const y = -1 + (2 * (i + 0.5)) / count;
		const ring = Math.sqrt(1 - y * y);
		const lon = i * Math.PI * (3 - Math.sqrt(5));
		return normalize([
			ring * Math.cos(lon) + (noise(i) - 0.5) * wobble,
			y + (noise(i + 0.3) - 0.5) * wobble,
			ring * Math.sin(lon) + (noise(i + 0.6) - 0.5) * wobble
		]);
	});
}

// A small mark lying on the skin, its long side pointing at the crown.
function dab(at: Vec, long: number, wide: number, taper = 0, sides = 7): Vec[] {
	const [x, y, z] = at;
	const dot = CROWN[1] * y;
	const t = normalize([-dot * x, CROWN[1] - dot * y, -dot * z]);
	const b: Vec = [y * t[2] - z * t[1], z * t[0] - x * t[2], x * t[1] - y * t[0]];
	return Array.from({ length: sides }, (_, i) => {
		const u = Math.cos((i / sides) * TAU) * long;
		const v = Math.sin((i / sides) * TAU) * wide * (1 - taper * Math.cos((i / sides) * TAU));
		return [x + t[0] * u + b[0] * v, y + t[1] * u + b[1] * v, z + t[2] * u + b[2] * v] as Vec;
	});
}

const marks = (points: Vec[], size: number, stretch = 1, taper = 0, sides?: number) =>
	points.map((p, i) => {
		const s = size * (0.6 + noise(i + 0.9) * 0.8);
		return dab(p, s * stretch, s, taper, sides);
	});

const nudge = (points: Vec[], by: number) =>
	points.map(([x, y, z]) => normalize([x + by, y + by, z]));

function crown(leaves: number, outer: number, inner: number, sharp = 1.6): Vec[] {
	return Array.from({ length: 160 }, (_, i) => {
		const lon = (i / 160) * TAU;
		const reach = outer * (0.86 + noise(Math.floor((i / 160) * leaves + 0.5) % leaves) * 0.28);
		const a = inner + (reach - inner) * Math.abs(Math.cos((lon * leaves) / 2)) ** sharp;
		return [Math.sin(a) * Math.cos(lon), -Math.cos(a), Math.sin(a) * Math.sin(lon)] as Vec;
	});
}

function stripe(index: number, total: number): Vec[] {
	const steps = 180;
	const edge = (side: number) =>
		Array.from({ length: steps + 1 }, (_, i) => {
			const lat = (i / steps) * Math.PI;
			const seed = index * 91 + side * 40;
			const width =
				0.07 + 0.09 * smoothNoise(seed + i / 7) + 0.05 * smoothNoise(seed + i / 2);
			const lon =
				(index / total) * TAU +
				side * width +
				0.05 * Math.sin(lat * 7 + index * 2) * Math.sin(lat);
			return [
				Math.sin(lat) * Math.cos(lon),
				-Math.cos(lat),
				Math.sin(lat) * Math.sin(lon)
			] as Vec;
		});
	return [...edge(1), ...edge(-1).reverse()];
}

const pores = (count: number, size: number, dark: string, bright: string): Layer[] => {
	const points = scatter(count, 1.5);
	return [
		{ color: bright, shapes: marks(nudge(points, 0.0045), size) },
		{ color: dark, shapes: marks(points, size) }
	];
};

export const FRUITS: Fruit[] = [
	{
		name: 'orange',
		sky: '#bfe3ff',
		ink: '#0b2e6b',
		light: '#ffb13d',
		skin: '#ff8a12',
		shade: '#e65c00',
		flesh: '#ffb21f',
		fleshEdge: '#ff8412',
		pith: '#fff1d6',
		slice: 'citrus',
		layers: () => [
			...pores(1900, 0.0066, '#d9570066', '#ffd08a80'),
			{ color: '#2f7d32', shapes: [crown(5, 0.13, 0.05)], onTop: true },
			{ color: '#8bc34a', shapes: [crown(5, 0.045, 0.035)], onTop: true }
		]
	},
	{
		name: 'strawberry',
		sky: '#ffd9e4',
		ink: '#7a0420',
		light: '#ff5a55',
		skin: '#e81f35',
		shade: '#b00826',
		flesh: '#ffe3e0',
		fleshEdge: '#ff5a5f',
		pith: '#ff8a8a',
		slice: 'berry',
		layers: () => {
			const points = scatter(420, 0.25);
			return [
				{ color: '#a3062499', shapes: marks(points, 0.021, 1.45, 0.25, 20) },
				{ color: '#ffd76a', shapes: marks(nudge(points, 0.003), 0.0125, 1.6, 0.45, 20) },
				{ color: '#23803a', shapes: [crown(9, 0.36, 0.08, 1.2)], onTop: true },
				{ color: '#6cc04a', shapes: [crown(9, 0.2, 0.04, 1.4)], onTop: true }
			];
		}
	},
	{
		name: 'lime',
		sky: '#e6dcff',
		ink: '#3d1d78',
		light: '#b4e04a',
		skin: '#74bb22',
		shade: '#3f8a12',
		flesh: '#d6ee7a',
		fleshEdge: '#9ccc3c',
		pith: '#f6fbdc',
		slice: 'citrus',
		layers: () => [
			...pores(2100, 0.0056, '#2f740f66', '#dcf59a80'),
			{ color: '#5d7a1c', shapes: [crown(6, 0.07, 0.05)], onTop: true },
			{ color: '#c9b26a', shapes: [crown(6, 0.035, 0.03)], onTop: true }
		]
	},
	{
		name: 'plum',
		sky: '#ffe27a',
		ink: '#46125e',
		light: '#9a55b8',
		skin: '#652a86',
		shade: '#3b1157',
		flesh: '#ffc94d',
		fleshEdge: '#f08a1d',
		pith: '#c2408f',
		slice: 'stone',
		layers: () => [
			{ color: '#e3c1f555', shapes: marks(scatter(1500, 2.4), 0.0042) },
			{ color: '#3b1157aa', shapes: [crown(3, 0.12, 0.09, 1)], onTop: true },
			{ color: '#7a5a2a', shapes: [crown(5, 0.05, 0.04)], onTop: true }
		]
	},
	{
		name: 'lemon',
		sky: '#a5e3e0',
		ink: '#0b4450',
		light: '#fff07a',
		skin: '#ffd91f',
		shade: '#e8a800',
		flesh: '#fff3a0',
		fleshEdge: '#ffe04a',
		pith: '#fffdf0',
		slice: 'citrus',
		layers: () => [
			...pores(1700, 0.0072, '#d6950066', '#fffbd0a0'),
			{ color: '#7c9a2e', shapes: [crown(5, 0.09, 0.05)], onTop: true },
			{ color: '#c8d873', shapes: [crown(5, 0.04, 0.03)], onTop: true }
		]
	},
	{
		name: 'watermelon',
		sky: '#ffc3b5',
		ink: '#0c4424',
		light: '#8fd06a',
		skin: '#4fa64a',
		shade: '#1f6d33',
		flesh: '#ff6a6a',
		fleshEdge: '#f03a4c',
		pith: '#e9f7cf',
		slice: 'melon',
		layers: () => [
			{ color: '#125a2bdd', shapes: Array.from({ length: 11 }, (_, i) => stripe(i, 11)) },
			{ color: '#c9b26a', shapes: [crown(5, 0.06, 0.045)], onTop: true }
		]
	}
];

const skins = new Map<Fruit, Layer[]>();

export type Pose = { x: number; y: number; r: number; roll: number; spin: number };

export function drawFruit(ctx: CanvasRenderingContext2D, fruit: Fruit, pose: Pose) {
	const { x, y, r, roll, spin } = pose;
	let layers = skins.get(fruit);
	if (!layers) skins.set(fruit, (layers = fruit.layers()));

	ctx.save();
	ctx.translate(x, y);

	const body = ctx.createRadialGradient(-0.3 * r, -0.5 * r, 0, 0, 0, r * 1.05);
	body.addColorStop(0, fruit.light);
	body.addColorStop(0.5, fruit.skin);
	body.addColorStop(1, fruit.shade);
	disc(ctx, r, body);

	const rim = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
	rim.addColorStop(0, fruit.shade + '00');
	rim.addColorStop(1, fruit.shade + 'b0');

	const cos = Math.cos(roll - LEAN);
	const sin = Math.sin(roll - LEAN);
	ctx.rotate(spin);
	const spinCos = Math.cos(spin);
	const spinSin = Math.sin(spin);
	const { clientWidth: width, clientHeight: height } = ctx.canvas;
	let shaded = false;
	for (const { color, shapes, onTop } of layers) {
		if (onTop && !shaded) {
			disc(ctx, r, rim);
			shaded = true;
		}
		ctx.beginPath();
		for (const shape of shapes) {
			// A mark is so small that its first corner tells whether it is in sight
			const [mx, my, mz] = shape[0];
			if (shape.length <= MARK_SIDES) {
				const flatY = my * cos - mz * sin;
				const left = x + r * (mx * spinCos - flatY * spinSin);
				const top = y + r * (mx * spinSin + flatY * spinCos);
				if (my * sin + mz * cos < 0) continue;
				if (
					left < -MARGIN ||
					top < -MARGIN ||
					left > width + MARGIN ||
					top > height + MARGIN
				)
					continue;
			} else if (!shape.some(([, py, pz]) => py * sin + pz * cos > 0)) continue;

			for (let i = 0; i < shape.length; i++) {
				const [px, py, pz] = shape[i];
				let sx = px;
				let sy = py * cos - pz * sin;
				// Corners that are round the back slide along the outline
				if (py * sin + pz * cos < 0) {
					const edge = Math.hypot(sx, sy) || 1;
					sx /= edge;
					sy /= edge;
				}
				if (i) ctx.lineTo(sx * r, sy * r);
				else ctx.moveTo(sx * r, sy * r);
			}
			ctx.closePath();
		}
		ctx.fillStyle = color;
		ctx.fill();
	}
	ctx.restore();
}

function disc(ctx: CanvasRenderingContext2D, r: number, fill: string | CanvasGradient) {
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, TAU);
	ctx.fillStyle = fill;
	ctx.fill();
}

// The same fruit cut in half.
export function drawSlice(ctx: CanvasRenderingContext2D, fruit: Fruit, { x, y, r, spin }: Pose) {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(spin);
	disc(ctx, r, fruit.skin);
	disc(ctx, r * 0.965, fruit.pith);

	const flesh = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.93);
	flesh.addColorStop(0, fruit.flesh);
	flesh.addColorStop(1, fruit.fleshEdge);

	if (fruit.slice === 'citrus') {
		const segments = 11;
		const wedge = TAU / segments;
		ctx.lineJoin = 'round';
		for (let i = 0; i < segments; i++) {
			ctx.save();
			ctx.rotate(i * wedge + (noise(i) - 0.5) * 0.05);
			ctx.beginPath();
			ctx.moveTo(r * 0.14, 0);
			ctx.arc(0, 0, r * 0.88, -wedge * 0.42, wedge * 0.42);
			ctx.closePath();
			ctx.fillStyle = ctx.strokeStyle = flesh;
			ctx.lineWidth = r * 0.045;
			ctx.stroke();
			ctx.fill();

			// Juice sacs
			ctx.beginPath();
			for (let j = 0; j < 46; j++) {
				const seed = i * 53 + j;
				const from = 0.2 + noise(seed) * 0.52;
				const angle = (noise(seed + 0.5) - 0.5) * wedge * 0.76;
				const length = 0.06 + noise(seed + 0.2) * 0.1;
				ctx.moveTo(Math.cos(angle) * from * r, Math.sin(angle) * from * r);
				ctx.lineTo(
					Math.cos(angle) * (from + length) * r,
					Math.sin(angle) * (from + length) * r
				);
			}
			ctx.strokeStyle = fruit.pith + '66';
			ctx.lineWidth = r * 0.009;
			ctx.lineCap = 'round';
			ctx.stroke();
			ctx.restore();
		}
	} else {
		disc(ctx, r * (fruit.slice === 'melon' ? 0.9 : 0.94), flesh);

		ctx.beginPath();
		for (let i = 0; i < 90; i++) {
			const angle = (i / 90) * TAU;
			const from = 0.3 + noise(i) * 0.25;
			const to = 0.6 + noise(i + 0.4) * 0.28;
			ctx.moveTo(Math.cos(angle) * from * r, Math.sin(angle) * from * r);
			ctx.lineTo(Math.cos(angle) * to * r, Math.sin(angle) * to * r);
		}
		ctx.strokeStyle = '#ffffff3d';
		ctx.lineWidth = r * 0.006;
		ctx.stroke();

		if (fruit.slice === 'melon') {
			ctx.beginPath();
			for (let i = 0; i < 34; i++) {
				const angle = (i / 34) * TAU + noise(i) * 0.12;
				const at = (i % 2 ? 0.7 : 0.5) + noise(i + 0.7) * 0.08;
				const [sx, sy] = [Math.cos(angle) * at * r, Math.sin(angle) * at * r];
				ctx.moveTo(sx, sy);
				ctx.ellipse(sx, sy, r * 0.026, r * 0.014, angle, 0, TAU);
			}
			ctx.fillStyle = '#2a1210';
			ctx.fill();
		}
		if (fruit.slice === 'stone') {
			disc(ctx, r * 0.3, '#a4521c');
			disc(ctx, r * 0.27, '#7a3a14');
		}
	}
	ctx.restore();
}
