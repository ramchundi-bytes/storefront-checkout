# storefront-checkout

Checkout pricing and payment authorization for the storefront.

**Live status board:** https://ramchundi-bytes.github.io/storefront-checkout/ (add `?clock=02:05` to start its clock at 2:05 AM)

- `src/pricing.js` prices an order: line totals, bulk discount, promo codes, shipping and tax, all in whole cents.
- `src/checkout.js` prices an order and authorizes its payment. The payment provider accepts only a positive whole number of cents.
- `monitor/synthetic.js` places a fixed set of synthetic orders. It runs after every release; failures alert on-call.
- `index.html` + `board/` is the live status board. It plays simulated customer traffic through the released code.

## Working on it

```sh
npm test            # unit tests (Node 20+, no dependencies)
npm run monitor     # synthetic checkout against the code in src/
scripts/build-site.sh local && npx --yes serve _site   # the status board, locally
```

## Releases

Every push to `main` runs the tests, publishes the status board with that release's code, then runs the
synthetic checkout. When synthetic orders fail, the release workflow posts the report to the on-call alert
hook (`ALERT_HOOK_URL` and `ALERT_HOOK_TOKEN` repository secrets).

Changes go through pull requests; `main` is what customers run.

## Demo reset

`scripts/reset-demo.sh` closes open pull requests, restores a healthy `main` if needed and re-opens the
"Simplify discount rounding" pull request, ready to merge. If GitHub refuses to open the pull request, the script
tries again a few times, then prints the link to open it by hand.
