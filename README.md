# donate.ren ✿

A tiny static donation page for Shirasaka Ren. Built with plain HTML, CSS and JavaScript; no payment gateway, dependency installs, server, analytics or runtime third-party requests.

## Use

- `/` — open-amount QRIS
- `/10000` or `/10k` — Rp10.000
- `/12345` — Rp12.345
- `/1m` — Rp1.000.000
- Positive integer IDR amounts from 1 to 10,000,000. Decimal k/m shorthand is accepted only when it resolves to whole rupiah.

Both the custom domain and `https://shirasakaren.github.io/donate/` are supported. The build pre-renders popular payment URLs as real directories. Other arbitrary direct URLs work through the custom Pages `404.html` fallback, which means the initial HTTP response can be 404 even though the correct payment page is displayed. In-app navigation updates the URL without a redirect.

## Local development

Node.js 20+ (no packages to install):

```sh
npm test
npm run build
npm run dev
```

Open http://127.0.0.1:4173. The local preview mimics the GitHub Pages fallback. Deploy only `dist/`.

## GitHub Pages

1. Push this source repository to `main`.
2. In **Settings → Pages → Build and deployment**, choose **GitHub Actions**.
3. In **Settings → Pages → Custom domain**, set `donate.ren`. Configure the appropriate DNS records for GitHub Pages and enable HTTPS once DNS is ready. The CNAME file is included, but the Pages setting is authoritative for Actions deployments.
4. Under **Actions → GitHub Pages**, run the workflow if needed.

Pushes to main test, build and deploy; pull requests test and build without deploying. The workflow uses minimal job permissions.

## Payment configuration

The static QRIS payload and fixed-amount template are in `site/assets/qris.mjs`; the tests compare against nine DANA-issued QR scans (one static and eight fixed). Do not substitute a different merchant's QR data or change the recipient without revalidating all fixtures. The browser locally encodes QRIS data with a four-module quiet zone.

The owner-supplied Ethereum, Bitcoin, Solana and TRON mainnet addresses are configured in `site/assets/payments.mjs`, with copy and QR controls. Other HTTPS payment links can also be added here. Address format/checksum validation does not verify control or ownership. The configuration is public; **never add private keys, seed phrases, tokens, or secrets**. Test each address, network and payment link first.

## Important

These QRIS payloads match DANA-issued samples byte-for-byte, but a valid QR or CRC is not proof that an acquirer accepts a newly generated dynamic QR. Confirm support with DANA and verify a small live payment and repeat payment before using this in production. This static site cannot detect or confirm payment; check the actual recipient, amount and transaction in DANA Bisnis. Provider limits and fees may apply.

## Third-party code

The local QR generator is Kazuhiko Arase's [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT, vendored from Git blob df13f829bf41f36b82f0ed85751ed3b4c39cfeb8. License: `site/assets/vendor/LICENSE.txt`. The QRIS logo and cryptocurrency icons are stored locally in `site/assets/logos/`. See `SOURCES.md` there for source and license details. No generated illustrations, tracking or remote font dependencies.
