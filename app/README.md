# Demo app

The page judges and users open. It works on a phone inside Keplr's or Leap's built-in browser, and on a laptop with either extension.

## What it shows

1. **Your ME ID.** Whether your address has a verified, active ME ID.
2. **Your Pass.** If you have one, a card showing what it proves, the ME ID it's tied to, and when it expires. If not, the steps to get one: prove on your own device with the prover, then send just the proof file. The page checks that file in the browser before your wallet signs anything.
3. **The demo fund.** Deposits only work with a valid Pass. Withdrawing what you put in always works.

There's also a "for apps" box that shows the single question any app on ME asks the registry, with the live answer.

You can look at any address without a wallet: put it in the "check any address" box, or add it after `#` in the link.

## Where the contract addresses come from

- When the site is published, `run-records/mechain_400-1.json` (written by `scripts/me.mjs deploy`) is copied in as `deployment.json`.
- Or add them to the link: `?registry=me1…&vault=me1…`

## Running it locally

```bash
cd app && python3 -m http.server 8000
# open http://localhost:8000/?registry=me1…&vault=me1…
```

## Publishing

The `demo app` GitHub Actions workflow publishes this folder to GitHub Pages on every push to `main`. Pages has to be switched on once: repo **Settings → Pages → Source: GitHub Actions**.

## Notes

- No code is loaded from a CDN. The chain library is bundled into `vendor/cosmjs.js`; rebuild it with `scripts/bundle-app.sh`.
- Your document is never touched by this page. Only the proof file is read, and only the proof goes on-chain.
