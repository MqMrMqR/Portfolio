# Application update notifications

The public feed serves release metadata for each registered app and target. Vellayer includes Matte, Nib and Present, which share its version, installer, and notification preference.

## Current feed

`GET https://mqmr.bio/api/updates/v1/vellayer/windows-x64/stable.json`

The following document is an example. Read the version at runtime.

```json
{
  "schemaVersion": 1,
  "appId": "vellayer",
  "platform": "windows-x64",
  "channel": "stable",
  "version": "0.5.0",
  "releaseUrl": "https://github.com/MqMrMqR/Vellayer/releases/tag/v0.5.0"
}
```

- Use a plain HTTPS GET with no query parameters, credentials, device identifier, or installed version. HEAD is also supported. Reject redirects and browser challenges. Allow eight seconds total, including any retry after a 304 and reading up to 16,384 decoded bytes.
- Accept exactly the six fields above. Store the full ETag, including its `W/` prefix, alongside the last validated document. Send it in If-None-Match on later checks. A 304 means reuse that document and compare again with the currently installed version. If that document is absent or invalid, retry once without If-None-Match.
- Verify the schema, app ID, platform and channel. Compare three numeric version components in order. Each component has 1–9 digits with no redundant leading zero. A pre-release build needs an explicit comparison policy before integration.
- Only show a notice for a newer release. Allow dismissal and skipping a version. Open the exact release page in the browser only after a user action. Derive the URL from the approved repository and version and check for exact equality. Never download or run a file in the background.
- Retry transient failures later. Avoid blocking startup. A reasonable default is one automatic check per 24 hours with a manual check in About. Store preferences and the time of the last successful check locally.
- The server caches public results for up to five minutes. The cache interval and client check interval are independent. This endpoint does not push notifications.

## Responses

| Status | Meaning |
| --- | --- |
| 200 | Valid public release metadata |
| 304 | Document unchanged |
| 400 | Unexpected query parameters |
| 404 | Unknown feed |
| 405 | Unsupported method |
| 503 | Upstream temporarily unavailable, incomplete release, or failed validation. Honor Retry-After (currently 900 seconds). |

On network, parsing or validation failures, leave the last known good state intact. Do not report a successful check.

The primary lookup uses the repository's latest stable release metadata. If GitHub returns 403 or 429, the worker inspects the public latest-release redirect and the download redirect for each configured file under the same tag. Both paths require a 200 on the exact public release page without following redirects. All GitHub requests share one six-second deadline. Both paths produce identical JSON and the same weak ETag across content encodings. A missing or unrecognized redirect fails the check. The `X-Release-Source` header identifies the successful path.

## Register another app

1. Collect its lowercase app ID, operating system and architecture, public GitHub repository, stable release tag format and required asset names. Choose one update identity per independently distributed application.
2. Add one fixed entry in `deployment/update-feeds.mjs`. The worker only queries the configured repository. A release needs a published stable tag such as `v1.2.3` and every required file uploaded under that tag. Vellayer requires its MSI, portable ZIP, and standalone EXE.
3. Add a test in `tests/updates.test.mjs` and run `npm test --prefix tests`. Build the site with `node build-static.mjs` and deploy the existing device-session worker with its current config. Run `node tools/verify-updates.mjs` to check the public feed, conditional requests, tag, release page and uploaded assets. This live check also uses the public GitHub API. Run the offline tests for 503 behavior.
4. Future stable releases with the same naming scheme are picked up from the repository's latest release on cache refresh. No website deployment or application write access to the website is needed.

To connect a client, return the app ID, target, channel, version source, repository, tag and filenames, a sample request and response, and local test results. Never include secrets.
