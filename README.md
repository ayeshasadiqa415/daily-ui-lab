# Daily UI Lab

Small, working UI features. Each one is built twice, once in **React with TypeScript** and once in **Vue 3 with JavaScript**, on a shared, tested TypeScript core. The app shows both versions side by side.

**[Open the live demo](https://ayeshasadiqa415.github.io/daily-ui-lab/)**

[![CI](https://github.com/ayeshasadiqa415/daily-ui-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/ayeshasadiqa415/daily-ui-lab/actions/workflows/ci.yml)

## Features

| Date | Feature | What it does |
| --- | --- | --- |
| 2027-01-02 | [White-label theme builder](src/features/2027-01-02-theme-builder) | Turns one brand colour or a logo into readable light and dark themes, ready to copy as CSS. |
| 2027-01-01 | [Onboarding planner](src/features/2027-01-01-onboarding-planner) | Plans a new hire’s first weeks with working-day due dates and tasks that wait for each other. Saves in the browser. |
| 2026-12-31 | [Sign-in walkthrough](src/features/2026-12-31-sign-in-walkthrough) | Steps through an OAuth 2.0 and OpenID Connect sign-in with real PKCE values, and shows how attacks on it fail. |
| 2026-12-30 | [Schema form](src/features/2026-12-30-schema-form) | Turns a JSON schema into a working form with conditional fields, validation and typed output. |
| 2026-12-29 | [Role permission matrix](src/features/2026-12-29-role-permission-matrix) | Edits roles that inherit from each other, and explains why each permission is allowed or denied. |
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
