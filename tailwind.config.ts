import type { Config } from 'tailwindcss';

export default {
	content: ['./src/**/*.{html,js,svelte,ts}'],
	future: { hoverOnlyWhenSupported: true },

	theme: {
		extend: {}
	},

	plugins: []
} satisfies Config;
