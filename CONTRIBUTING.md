# Adding a feature

- Add one folder in `src/features/`, laid out as the README describes, and one row at the top of the README table.
- Read the README table first. Pick an idea that solves a different problem from every feature there, not a variation.
- Make it genuinely useful and finished: real logic in `core.ts`, edge cases handled, keyboard and screen-reader friendly, and readable in light and dark mode.
- Both views offer the same behaviour. React is TypeScript. Vue uses `<script setup>` in JavaScript.
- Prefix the feature's CSS classes and use the variables in `src/style.css`.
- Add no dependency unless the feature cannot work without it.
- Run `npm test` and `npm run build`, and try both views in a browser before pushing. Never push a failing build.
- One commit per finished feature, dated when it was really made.
