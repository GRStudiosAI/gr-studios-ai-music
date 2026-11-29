# GR Studios AI Music Website

The website's active entry point is the native HTML/CSS/JavaScript frontend in this directory. The Vite build bundles its local assets for static hosting; it does not deploy or run a server.

## GitHub Pages

- Run `npm run build`; publish the generated `dist/` directory.
- The site uses the custom-domain root path (`/`). Keep the existing `CNAME` file and configure the GitHub Pages custom domain to match it.
- The build includes `.nojekyll`, runtime files from `data/`, and a Vite-processed `404.html` shell for direct navigation and refreshes on client-side routes.
- Site images and other static assets live under `public/`; there are no image files at the project root.
- Local files under `public/uploads/` are excluded from the build; media uploads use the existing backend API and storage integration.
- No GitHub Actions workflow is required or created.

## Public connection settings and backend

`data/public-config.json` is downloaded by the browser. `apiOrigin` must be the HTTPS origin of the existing Music API. The `firebase` object contains only Firebase browser configuration (`apiKey`, `projectId`, `authDomain`, and `databaseId`); these values are public client settings, not administrative credentials. Configure Firebase Authentication and Firestore rules for the deployed domain.

Static hosting cannot perform private operations. Keep Stripe secret keys and webhook signing secrets, R2 access keys, OAuth client secrets, and other private credentials on the existing backend. Stripe checkout/webhooks, authenticated API routes, media upload reservations, R2 signing, and other protected operations require that backend, its CORS configuration, and the published API origin. Do not put backend secrets in this repository, `data/public-config.json`, browser environment variables, HTML, or JavaScript.

The GitHub Pages build does not provide an API server; the existing secure backend must remain available separately for backend-dependent features and Android API compatibility.

## Local checks

```text
npm test
npm run lint
npm run build
```
