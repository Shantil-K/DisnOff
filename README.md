# DisnOff

> Patch-based ad-block layer for the stock Disney+ app on rooted LG webOS TVs.
> Built on [OffCore](https://github.com/Shantil-K/OffCore), a fork of [AmazOff](https://github.com/azoffshowy/AmazOff). A sister project of [HotsOff](https://github.com/Shantil-K/HotsOff).

![Screenshot](./Screenshot.png?raw=true)

## Overview

**DisnOff** is an IPK application for **rooted LG webOS TVs**. It patches the installed Disney+ app (`com.disney.disneyplus-prod`, from the store or sideloaded):

- **Removes VOD pre-rolls and mid-rolls**: Empties playback orchestration insertion points and ranges so the player schedules zero ad cues.
- **Removes pause ads**: Blocks pause ad decision and image fetch network requests (`*.ads.digital.disneyadvertising.com`, `prod-frida-origin.bamgrid.com`, `beacons.digital.disneyadvertising.com`, `ad.doubleclick.net`), removes pause ad payloads, and injects CSS to suppress pause overlays.
- **Scope**: Focused strictly on disabling **mid-roll / pre-roll ads and pause ads**, leaving all standard app features (profiles, browsing, playback controls, and live streams) completely untouched.

Because the stock app itself is patched, every launch path—including the magic remote, home launcher tile, and deep links—opens the ad-free version.

DisnOff requires **[Homebrew Channel](https://www.webosbrew.org/)** to be present and functional.

---

## How it works

The Disney+ webOS app runs inside the webOS WebAppManager. DisnOff places a WebAppManager user script (`webOSUserScripts/userScript.js`) into the installed Disney+ app directory. When Disney+ starts, WebAppManager injects this script into every page of the app.

The patch design aligns directly with the bytecode patches developed in [morphe-androidtv-patches](https://github.com/Paresh-Maheshwari/morphe-androidtv-patches):

1. **Pre-rolls & Mid-rolls (Insertion points & ranges)**: In Morphe Android TV, `Insertion.getPoints()` and `Insertion.getRanges()` in DSS SDK and DMP (Disney Media Platform) are patched to return an empty list. In webOS, DisnOff intercepts BAMGrid/DSS network responses, clearing `insertion.points`, `insertion.ranges`, and all ad cue lists (`adBreaks`, `interstitials`, `adPods`, `cuePoints`).
2. **Pause ads**: In Morphe, `MediaXPauseSession.started()` is patched with `return-void` to prevent the Glide network fetch from `prod-frida-origin.bamgrid.com` and beacons to `beacons.digital.disneyadvertising.com`. In webOS, DisnOff hooks XHR/fetch/sendBeacon to block these endpoints, neutralizes pause ad metadata, and injects CSS rules to hide pause overlays.

See [development/NOTES.md](development/NOTES.md) for full technical details.

---

## Requirements

- Rooted LG webOS TV (e.g. via [webosbrew / rootmy.tv](https://www.webosbrew.org/))
- [Homebrew Channel](https://www.webosbrew.org/)
- Stock Disney+ app (`com.disney.disneyplus-prod`), installed from the LG Content Store or sideloaded (decrypted)

> **Status:** experimental. On an LG C2 (webOS 25) the patch installs, Disney+ (24.5.16, web player
> 26.22.2) starts with it and shows the "DisnOff loaded" toast. Ad removal during playback is **not yet
> verified**: Disney+ is not available in the tester's region. Reports are welcome.
>
> A sideloaded Disney+ must be a **decrypted** IPK. A store IPK installed with Device Manager keeps its
> encrypted `index.html` and shows "Unable to load (-2)", with or without DisnOff.

---

## Installation

> **Upgrading from 0.2.0 or older:** the app id changed from `com.disnoff.patcher` to
> `io.github.shantil-k.disnoff`, so the new version installs as a separate app. Open the new
> DisnOff once (it takes over the Autostart entry), then uninstall the old one.

Install the `.ipk` using **[Device Manager for webOS](https://github.com/webosbrew/dev-manager-desktop)** or via the Homebrew Channel.

---

## Usage

1. Launch **DisnOff** from the TV app launcher.
2. Press **Start Service** (installs the patch and closes Disney+ if it was running).
3. **Recommended:** Enable **Autostart** – the patch is re-applied at every boot. Autostart runs only at boot: after a Disney+ update, reboot the TV or press **Start Service** again.
4. **Launch Disney+**.

**Notes:**
- A **"DisnOff loaded"** toast confirms the patch when Disney+ starts.
- **Stop Service** removes the user script and restores the original configuration. With **Autostart** on, the patch comes back at the next boot: turn Autostart off too to keep it removed.
- Check the **Details** page log if you encounter any issues.

---

## Building

DisnOff is a service on top of [OffCore](https://github.com/Shantil-K/OffCore) (git submodule in `core/`).
The Disney+ specific part is `userscript/rules.js`, `service.json`, `hosts.block` and `theme.css`.

```bash
git clone --recurse-submodules https://github.com/Shantil-K/DisnOff
cd DisnOff
node tests/rules.test.js
npm install -g @webos-tools/cli
node core/build/build.js            # -> dist/io.github.shantil-k.disnoff_<version>_all.ipk + manifest
```

---

## License

DisnOff is licensed under the **GNU General Public License v3.0**, see [LICENSE](LICENSE).

---

## Credits & third-party licenses

- DisnOff is built on [OffCore](https://github.com/Shantil-K/OffCore), which is derived from
  [AmazOff](https://github.com/azoffshowy/AmazOff) by azoffshowy (MIT; the notice is kept in OffCore).
  Third-party UI libraries (js-spatial-navigation, MPL 2.0; webOSTVjs, Apache 2.0) are listed there.
- The patch logic was informed by the Disney+ patches in [morphe-androidtv-patches](https://github.com/Paresh-Maheshwari/morphe-androidtv-patches) by RookieEnough, Paresh-Maheshwari, chiggi, and ajstrick81.
- DisnOff is not affiliated with Disney or Disney+. Disney+ is a trademark of its owner.
