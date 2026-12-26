# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```bash
# create a new project in the current directory
npx sv create

# create a new project in my-app
npx sv create my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Product icons

Claude draws an icon for each product. This needs two server-side variables, in `.env` locally and in Vercel for the live site:

- `CLAUDE_KEY`: a Claude API key
- `FIREBASE_SERVICE_ACCOUNT`: the contents of a Firebase service account key file, or locally just its file name

Without them the app shows first letters instead. Redeploy after changing them in Vercel. The database rules are in `database.rules.json`.

## Visitor statistics

Set `VITE_FIREBASE_MEASUREMENT_ID` to the measurement ID of the Firebase web app (`G-…`) to count visits with Google Analytics. Visitors are asked first, and nothing is loaded or counted without a yes.

## Building

To create a production version of your app:

```bash
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.
