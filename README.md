# Gmail Theme Sync

<a href="https://chromewebstore.google.com/detail/obngkbcpobkcikeenofjladgnognbhgi"><img src="docs/chrome-web-store-badge-rounded.png" alt="Available in the Chrome Web Store" height="58"></a>
<a href="https://addons.mozilla.org/firefox/addon/gmail-theme-sync/"><img src="docs/get-the-addon-firefox.svg" alt="Get the add-on for Firefox" height="58"></a>

A minimal browser extension that keeps Gmail's native theme in sync with the system theme.

It switches between Gmail's own Default and Dark themes, so Gmail remains responsible for styling every interface element. The extension does not invert colors or maintain a custom dark stylesheet.

## How To Use

1. Open Gmail.
2. Open the extension from the browser toolbar.
3. Enable **Follow system theme**.

When disabled, the extension leaves Gmail's selected theme unchanged.

## Permissions

- `storage`: remembers whether theme synchronization is enabled.

The extension runs only on Gmail and does not collect data.

## Development

Shared source lives in `src/`, with browser-specific manifests under `targets/`.

Build either target without external dependencies:

```bash
./scripts/build-target.sh chrome
./scripts/build-target.sh firefox
```

Load `dist/chrome` from `chrome://extensions`, or load `dist/firefox/manifest.json` as a temporary add-on from Firefox's `about:debugging`.

## License

MIT
