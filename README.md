# Jonathan Huang

Static Astro site with Tailwind CSS, MDX essays and optional React islands. Use Node 26 and pnpm.

Run `pnpm install` and `pnpm dev` for local development. Use `pnpm check` and `pnpm build` before deploying. The static output is in `dist`.

## Writing

Create a file in `src/essays` using `hello-world.mdx` as a template. The filename determines the URL. Use a quoted YYYY-MM-DD date in the front matter. The homepage lists posts newest first.

Keep images alongside the essay and reference them with Markdown. For interactive figures, import a React component into MDX and use `client:visible`.

## Inspiration

- https://jasperlu.com/blog/rl-design-taste/
- https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/
- https://ciechanow.ski/curves-and-surfaces/
