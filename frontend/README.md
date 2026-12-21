# HARBOR website

The landing and ME testnet demo are two pages of the same Next.js app:

| Route | Page |
|---|---|
| `/` | HARBOR landing |
| `/me-demo/` | ME testnet workspace: address lookup, wallets, Pass and fund |
| `/docs/` | Docs for ProofPass on ME Network |
| `/app`, `/app/demo`, `/markets/*` | Legacy Stellar console, simulation and markets |

The ME workspace comes from the repository's [`app/`](../app/). The build copies
it to `public/me-demo/` and uses [`run-records/mechain_400-1.json`](../run-records/mechain_400-1.json)
as its `deployment.json`. It doesn't use a separate copy of the app or contracts.
The legacy Stellar routes are prior work and do not use ME wallets or contracts.

## Run locally

Use Node.js 22 or newer. From the repository root:

```sh
cd frontend
npm ci
npm run dev
```

For a production check, run `npm test`, `npm run build`, then `npm start`.
Both `dev` and `build` generate `public/`. Edit the original sources rather
than the generated copy. No environment variables, wallet, or prover build
are needed to build the website or look up an address.

## Deploy to Vercel

Import this repository in Vercel or connect it to the existing HARBOR project.
In the project settings:

| Setting | Value |
|---|---|
| Framework Preset | Next.js |
| Root Directory | `frontend` |
| Include source files outside of the Root Directory in the Build Step | On |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | Leave the Next.js default |

The source-files setting lets the build read `app/` and `run-records/` at the
repository root. Don't use the root `vercel.json` for HARBOR: it still supports
the standalone demo-only deployment. The GitHub Pages workflow is unchanged.

After deploying, open `/`, follow **Open the ME demo**, look up a public ME
address without a wallet, then use the ProofPass logo to return to `/`.
