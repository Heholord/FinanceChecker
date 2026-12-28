# finance-checker

Client for FinanceChecker. Vue 2.7 + Vite. Data stays in the browser; nothing is sent anywhere.

## Requirements

- Node **18 or newer** (declared in `package.json` → `engines`).

## Project setup

```
npm install
```

### Compiles and hot-reloads for development

```
npm run dev          # alias: npm run serve
```

Dev server: http://localhost:8080

### Compiles and minifies for production

```
npm run build        # output in dist/, served under the /FinanceChecker/ base path
npm run preview      # serve the production build locally
```

### Lints files

```
npm run lint
```

### Deploy

```
npm run deploy       # builds, then force-pushes dist/ to the gh-pages branch
```

The site is published at https://heholord.github.io/FinanceChecker/, which is why
the production build uses `base: "/FinanceChecker/"` in `vite.config.js`. Change that
line and the deployed site breaks while local development still looks fine.
