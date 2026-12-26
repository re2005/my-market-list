export const MAX_NAME = 80;

// "Milk" and " milk" are the same. Database keys cannot hold . $ # [ ] or /
export const drawingKey = (name: string) =>
	encodeURIComponent(name.trim().toLowerCase()).replaceAll('.', '%2E');

// One library for everyone: what people type points to a product, and a product has one icon.
// Names are kept per language, because "room" is cream in Dutch.
export const namePath = (language: string, name: string) =>
	`library/names/${language}/${drawingKey(name)}`;
export const iconPath = (product: string) => `library/icons/${drawingKey(product)}`;

export function svgFrom(reply: string) {
	const svg = /<svg[\s\S]*<\/svg>/.exec(reply)?.[0];
	if (!svg || svg.length > 20_000 || !isWellFormed(svg)) return null;
	// Without it a browser does not show the file as an image
	return svg.includes('xmlns=')
		? svg
		: svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
}

// One wrong character and a browser shows nothing, for everyone who uses the icon
function isWellFormed(svg: string) {
	// A colour that does not exist turns black
	if (/(fill|stroke|color)="#(?!([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})")/i.test(svg)) return false;
	const open: string[] = [];
	let valid = true;
	const rest = svg
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(
			/<(\/?)([a-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/gi,
			(_, end, tag, attributes, empty) => {
				const names = attributes.match(/[\w:-]+(?=\s*=\s*["'])/g) ?? [];
				if (new Set(names).size < names.length) valid = false;
				if (end) valid &&= open.pop() === tag;
				else if (!empty) open.push(tag);
				return '';
			}
		);
	return valid && !open.length && !/[<>]|&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(rest);
}

// Only ever show a drawing through an <img>: scripts and outside links do not run in there
export const imageUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
