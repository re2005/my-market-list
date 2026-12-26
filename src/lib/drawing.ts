export const MAX_NAME = 80;

// "Milk" and " milk" share a drawing. Database keys cannot hold . $ # [ ] or /
export const drawingKey = (name: string) =>
	encodeURIComponent(name.trim().toLowerCase()).replaceAll('.', '%2E');

export function svgFrom(reply: string) {
	const svg = /<svg[\s\S]*<\/svg>/.exec(reply)?.[0];
	if (!svg || svg.length > 20_000) return null;
	// Without it a browser does not show the file as an image
	return svg.includes('xmlns=')
		? svg
		: svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
}

// Only ever show a drawing through an <img>: scripts and outside links do not run in there
export const imageUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
