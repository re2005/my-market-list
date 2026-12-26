// Every item name always prints the same sticker, so "Milk" is recognisable at a glance.

export const PALETTES = [
	{ bg: '#0a4fc4', ink: '#ffffff', accent: '#ffd21e' },
	{ bg: '#ffd21e', ink: '#a80019', accent: '#ffffff' },
	{ bg: '#d3122a', ink: '#ffffff', accent: '#ffd21e' },
	{ bg: '#0b7038', ink: '#fff6c2', accent: '#9be15d' },
	{ bg: '#ffffff', ink: '#0a4fc4', accent: '#d3122a' },
	{ bg: '#ff9cc2', ink: '#5b0a33', accent: '#ffffff' },
	{ bg: '#4a1d7a', ink: '#ffd9f0', accent: '#ff7bac' },
	{ bg: '#9adcf7', ink: '#0a2f6b', accent: '#ffffff' },
	{ bg: '#c4e538', ink: '#14472a', accent: '#ffffff' },
	{ bg: '#5a2a12', ink: '#ffe3a8', accent: '#e9a23b' },
	{ bg: '#00707a', ink: '#ffffff', accent: '#ffe08a' }
];

type Shape = 'circle' | 'oval' | 'pill' | 'leaf' | 'arch' | 'block' | 'scallop';

const SHAPES: { upTo: number; shapes: Shape[]; faces: string[]; size: number }[] = [
	{
		upTo: 5,
		shapes: ['circle', 'oval', 'circle', 'scallop', 'arch'],
		faces: ['wide', 'roman', 'italic'],
		size: 1.05
	},
	{
		upTo: 12,
		shapes: ['oval', 'pill', 'leaf', 'arch', 'block', 'scallop'],
		faces: ['wide', 'roman', 'italic', 'narrow'],
		size: 1
	},
	{
		upTo: 24,
		shapes: ['pill', 'leaf', 'block', 'scallop'],
		faces: ['roman', 'italic', 'narrow'],
		size: 0.9
	},
	{ upTo: Infinity, shapes: ['block', 'scallop'], faces: ['roman', 'narrow'], size: 0.72 }
];

const PRINTS = ['burst', 'keyline', 'stripes', 'dots', 'keyline'];

export function stickerFor(name: string) {
	const key = name.trim().toLowerCase();

	// FNV-1a
	let hash = 2166136261;
	for (const char of key) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);

	const roll = () => {
		hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
		hash ^= hash >>> 13;
		return hash >>> 0;
	};
	const pick = <T>(options: T[]) => options[roll() % options.length];

	const fit = SHAPES.find(({ upTo }) => [...key].length <= upTo)!;
	const shape = pick(fit.shapes);
	return {
		...pick(PALETTES),
		shape,
		// Half the depth of the lifted corner. Round ends lift less, or they would hide a letter.
		corner: shape === 'oval' || shape === 'pill' || shape === 'circle' ? 1.6 : 1.9,
		face: pick(fit.faces),
		print: pick(PRINTS),
		size: fit.size,
		// Long stickers tilt less, or their ends would run into the rows around them
		tilt: ((roll() % 70) / 10 - 3.5) * (fit.size < 1 ? 0.5 : 1)
	};
}

export const PEEL_ANGLE = 38;

// How far the sticker's outline extends from its centre towards the corner that peels.
export function peelReach(shape: Shape, width: number, height: number) {
	const angle = (PEEL_ANGLE * Math.PI) / 180;
	const sin = Math.sin(angle);
	const cos = Math.cos(angle);
	if (shape === 'oval') return Math.hypot((width / 2) * sin, (height / 2) * cos);
	const wanted = shape === 'circle' || shape === 'pill' ? Infinity : 14;
	const radius = Math.min(wanted, width / 2, height / 2);
	return (width / 2 - radius) * sin + (height / 2 - radius) * cos + radius;
}
