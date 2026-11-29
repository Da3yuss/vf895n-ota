# VF895N OTA

Custom OTA feed for Vodafone Smart Prime 6, LineageOS 13.1 (Android 6.0.1).

## Deployment

Deploy `worker.js` to the existing Cloudflare Worker using the supplied Wrangler configuration (or paste the file into the existing Worker editor and Deploy). With Wrangler authenticated, run `npx wrangler deploy` in this repository. Do not change the existing Worker name or subdomain.

The CMUpdater base URI is `https://vf895n-ota.daryusandrei740.workers.dev/api`. Both GET and POST are accepted. The Worker also serves `/api/v1/vf895n/unofficial/<incremental>` and `/v1/vf895n/unofficial/<incremental>`. The original installed build is 13.1-20170121-UNOFFICIAL-vf895n (incremental 9ff781c222, build time 1485037760).

## Publish a real update

1. Build and test a compatible full OTA ZIP for VF895N / LineageOS 13.1. Preserve the correct device assertions, update signing and recovery compatibility; do not upload a renamed, unrelated or untested ROM.
2. Obtain the actual values of `ro.build.date.utc` and `ro.build.version.incremental` from the new ROM's build.prop. The build timestamp must be newer than the existing ROM; publishing a release alone does not change it.
3. Compute the ZIP's real MD5 (for the legacy API). On Windows: `certutil -hashfile path-to-update.zip MD5`. Retain the SHA-256 separately for verification. The checksum does not replace package signing.
4. Create a GitHub Release with a simple unique tag (letters, digits, hyphens, dots), attach the ZIP to the release, and publish it as a normal release (not draft or prerelease).
5. In the release description, include a fenced JSON block (or raw JSON) in this format, replacing every placeholder with the actual value:

```json
{
  "device": "vf895n",
  "version": "13.1",
  "datetime": 0,
  "incremental": "REPLACE_WITH_NEW_BUILD_INCREMENTAL",
  "filename": "lineage-13.1-YYYYMMDD-UNOFFICIAL-vf895n.zip",
  "md5sum": "REPLACE_WITH_REAL_MD5"
}
```

This example is deliberately invalid and will not advertise an update. The Worker ignores mismatched device/version, missing ZIPs, non-new build timestamps and invalid metadata. The release filename must be of the form lineage-13.1-YYYYMMDD-UNOFFICIAL-vf895n.zip (or cm-13.1 equivalent). The metadata comes from up to 30 published releases and may be cached for up to 120 seconds. Updater requests use the response array, with a legacy result alias; the updater still compares the build date to the installed ROM. Downloads stream via the Worker to avoid direct GitHub TLS compatibility problems on Android 6. Actual large-file download and recovery installation must be tested on-device.

## Test

```bat
curl.exe -i "https://vf895n-ota.daryusandrei740.workers.dev/health"
curl.exe -i "https://vf895n-ota.daryusandrei740.workers.dev/api/v1/vf895n/unofficial/9ff781c222"
```

No valid release: HTTP 200 with empty arrays. GitHub API failure: HTTP 503. Valid newer release: nonempty response array. No ZIP or dummy update is supplied by this repository. Automatic checking is not automatic installation.
