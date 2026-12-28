# Daily UI Lab

Small, working UI features. Each one is built twice, once in **React with TypeScript** and once in **Vue 3 with JavaScript**, on a shared, tested TypeScript core. The app shows both versions side by side.

## Features

| Date | Feature | What it does |
| --- | --- | --- |
| 2026-12-28 | [Contrast fixer](src/features/2026-12-28-contrast-fixer) | Finds the closest text colour that passes WCAG contrast, keeping the original hue. |

## Run it

```sh
npm install
npm run dev
```

`npm test` runs the tests, and `npm run build` type-checks and builds the app.

## How a feature is laid out

```
src/features/YYYY-MM-DD-name/
  meta.ts        title, date and summary for the home page
  core.ts        framework-free logic
  core.test.ts   tests for that logic
  ReactView.tsx  React version, TypeScript
  VueView.vue    Vue 3 version, JavaScript
```

The home page finds new folders by itself.
