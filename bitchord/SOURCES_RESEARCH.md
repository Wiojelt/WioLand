# BitChord Audio Sources Research (2026-12-13)

Primary-source audit of `fmhy.net/audio`, `monochrome-music/monochrome`, `mornyeapp/Mornye`, and `web-scrobbler/web-scrobbler` for BitChord QuickJS modules.

## 1. Upstream Repository Findings

| Repository / Directory | Primary Source Evidence | Status for BitChord QuickJS Modules |
| --- | --- | --- |
| [`monochrome-music/monochrome`](https://github.com/monochrome-music/monochrome) | [`js/tracks-api.js`](https://github.com/monochrome-music/monochrome/blob/main/js/tracks-api.js) migrated to `https://apiv2.monochrome.st/default`; [`js/playback-session.js`](https://github.com/monochrome-music/monochrome/blob/main/js/playback-session.js) enforces Cloudflare Turnstile (`?s=` session token) across `tracks.monochrome.st`, `apiv2.monochrome.st`, `apiv2n2.monochrome.st`, `search-api.monochrome.st`, `senl.monochrome.st`. | **Blocked (HTTP 401 on stream):** Search still returns HTTP 200, but `/track/:id` returns HTTP 401 without an interactive browser Turnstile session. Removed from `wiochord-lossless` primary slot to prevent silent YouTube fallback. |
| [`mornyeapp/Mornye`](https://github.com/mornyeapp/Mornye) | [`lib/constants/music_services.dart`](https://github.com/mornyeapp/Mornye/blob/main/lib/constants/music_services.dart) defines `spotify`, `deezer`, `tidal`, `qobuz`, `amazon`, and `local` provider slots for its Flutter + Rust personal library / extension host. | **Not a public stream host:** Client/library utility; does not expose unauthenticated public FLAC endpoints. |
| [`web-scrobbler/web-scrobbler`](https://github.com/web-scrobbler/web-scrobbler) | [`src/core/connectors.ts`](https://github.com/web-scrobbler/web-scrobbler/blob/master/src/core/connectors.ts) (382 connectors) lists open/public platforms: **Audius**, **HearThis.at**, **Internet Archive**, **Relisten.net**, **Mirlo**, **Jamendo**, **Radio Paradise**, **Bandcamp**, **Funkwhale**, **Navidrome**. | **Actionable open APIs found:** Audius (`api.audius.co/v1`), HearThis.at (`api-v2.hearthis.at`), Relisten (`api.relisten.net`), Internet Archive (`archive.org`). |
| [`fmhy.net/audio`](https://fmhy.net/audio) ([`fmhy/edit/docs/audio.md`](https://github.com/fmhy/edit/blob/main/docs/audio.md)) | Lists open archives and royalty-free / public-domain catalogs: **Internet Archive**, **Musopen** (FLACs hosted on Wikimedia Commons & Archive), **Free Music Archive**, **Bandcamp Free**, **Phish.in**, **Funkwhale**, **UCSB Cylinders**. | **Actionable open FLAC catalogs found:** Wikimedia Commons FLAC (`commons.wikimedia.org/w/api.php`) and Internet Archive FLAC (`archive.org`). Commercial/DRM rippers excluded. |

## 2. Live HTTP & Byte-Level Verification (2026-12-13)

| Source | Endpoint Tested | Search | Stream / Bytes | Included in v1.5.0 |
| --- | --- | --- | --- | --- |
| **PencariMusic Hi-Res** | `stream.pencarimovie.com/.../music` | HTTP 200 (~1.9s) | HTTP 200 (`audio/x-flac`, 2964 kbps, 98 MB); occasional transient busy resolved via 1.2s retry | Yes (`pencarimusic` + `wiochord-lossless` #1) |
| **Wikimedia Commons FLAC** | `commons.wikimedia.org/w/api.php` | HTTP 200 (~500ms) | HTTP 206 (`audio/x-flac`, 94.7 MB, magic `fLaC`) | Yes (`wikimedia-flac` + `wiochord-lossless` #2) |
| **Internet Archive FLAC** | `archive.org/advancedsearch.php` | HTTP 200 (~1.6s) | Direct `.flac` download via `/metadata/` + `/download/` | Yes (`archive-flac` + `wiochord-lossless` #3) |
| **Audius Open 320** | `api.audius.co/v1/tracks/search` | HTTP 200 (~1.2s) | HTTP 206 (`audio/mpeg`, 320 kbps, magic `ID3`) | Yes (`audius-open` + `wiochord-lossless` #4) |
| **Monochrome (`tracks.monochrome.st`)** | `/track/155102871061270528` | HTTP 200 | **HTTP 401** (Cloudflare Turnstile required) | Removed from primary |
| **Jamendo** | `api.jamendo.com/v3.0/tracks/` | HTTP 200 (`code: 5`) | Requires registered `client_id` | No |
| **Mirlo** | `api.mirlo.space/v1/tracks` | HTTP 200 | Preview-only (`isPreview: true`) unless purchased | No |

## 3. FMHY Downloadable Open-Source Apps & REA Artifact Audit

| App / Package | Repo / Artifact | Backend / Protocol | Result |
| --- | --- | --- | --- |
| **KHInsider / KHI-DL** | [`khinsider.squid.wtf`](https://khinsider.squid.wtf/) & [`madLinux7/khi-explorer`](https://github.com/madLinux7/khi-explorer) | Public JSON API (`/api/search`, `/api/album?url=`, `/api/resolve?url=`) | **Integrated in v1.6.0 (`khinsider-flac`):** Verified HTTP 206, 14.9 MB, `fLaC` magic bytes, zero auth. |
| **ArchiveTune Modules** | [`rukamori/ArchiveTuneModules`](https://github.com/rukamori/ArchiveTuneModules) (`jiosaavn.arch` inspected via REA `open_binary` + `inspect_artifact`, sha256 `a571e261...`) | ZIP archive (`tidal.arch`, `qobuz.arch`, `jiosaavn.arch`); Tidal/Qobuz require user's own paid subscription tokens | Not credential-free; excluded. |
| **Squidify Desktop** | [`kobayashi90/squidify-desktop`](https://github.com/kobayashi90/squidify-desktop) (`www.squidify.org`) | Navidrome / OpenSubsonic (`0.64.2`) — `/rest/ping.view` requires user credentials (`code: 10`) | Account-gated Subsonic; excluded. |
| **BeatBoss / Audion / Nuclear / Revera** | [`TheVolecitor/BeatBoss`](https://github.com/TheVolecitor/BeatBoss), [`dupitydumb/Audion`](https://github.com/dupitydumb/Audion), [`nukeop/nuclear`](https://github.com/nukeop/nuclear), [`caruno-git/Revera`](https://github.com/caruno-git/Revera) | Plugin host architectures (QuickJS / Tauri / Flutter); no built-in unauthenticated FLAC backend of their own | Architecture reference only. |
| **Radio-Browser FLAC** | [`de1.api.radio-browser.info`](https://de1.api.radio-browser.info/json/stations/search?codec=FLAC&limit=3) | Official community open JSON API for live FLAC radio streams (Radio Paradise FLAC, Rondo Classic FLAC, etc.) | **Integrated in v1.7.0 (`radiobrowser-flac`):** Verified HTTP 206, 114.9 MB, `fLaC` magic bytes. |
| **HearThis.at Open** | [`api-v2.hearthis.at`](https://api-v2.hearthis.at/search/?t=house&count=2) | Official public JSON API for DJ sets & independent electronic tracks | **Integrated in v1.7.0 (`hearthis-open`):** Verified HTTP 206, 50.6 MB, `ID3` audio stream. |
| **Relisten.net & Phish.in** | [`api.relisten.net`](https://api.relisten.net/api/v3/search?q=grateful+dead), [`phish.in/api/v2`](https://phish.in/api/v2/tracks?per_page=2) | Public live-concert archive APIs over Internet Archive | Verified HTTP 200 & HTTP 206 (covered via `archive-flac`). |
| **khi-explorer ELF binary** | `khi-explorer-linux-amd64` (sha256 `aa0e43af...`, 3.49 MB) inspected via REA `open_binary` + `inspect_go_binary` | Native x86_64 ELF client targeting `downloads.khinsider.com` | Verified artifact; JSON backend `khinsider.squid.wtf` integrated directly. |

## 4. Extended Audit: 17 GitHub Repos, Squid Endpoints & New BitChord Addons (2026-12-31)

| Target / Group | Finding | Decision |
| --- | --- | --- |
| **Musopen 24-bit FLAC** (discovered via `grayguava/addon`) | `archive.org/metadata/musopen-dvd-in-lossless-flac-format` — 71 public-domain 24-bit FLAC recordings; verified HTTP 206, 159.1 MB, `fLaC` magic bytes, zero auth | **Integrated in v1.8.0 (`musopen-flac`)** |
| **`khinsider.squid.wtf`** | Public JSON OST archive (`/api/search`, `/api/album`, `/api/resolve`) | Already integrated (`khinsider-flac`) |
| **`saavn.squid.wtf` & `ncm.squid.wtf`** | Vite SPA frontends (`saavn-dl`, `NetEaseDL`); BitChord already ships native `JioSaavnSource.kt`; NetEase VIP/DRM downloader excluded | Excluded |
| **Commercial rippers / DRM / P2P** (`Antra`, `Flacora`, `very-good-downloader`, `FLACidal`, `flacidal-mobile`, `YouFLAC`, `tidekeeper`, `Qrip`, `Anattana-Labs/qobuz-api`, `monochrome`) | Commercial Tidal/Qobuz/Deezer/Apple rippers, Soulseek P2P, or Turnstile-gated (`HTTP 401`) proxies | Excluded (policy / access-control boundary) |
| **Client players** (`wora`, `Echo-Music`, `YouPlay`, `YumaPlayer`, `groovix`, `exhale`, `Lirava`) | Local / YouTube Music / hybrid client apps; do not host public unauthenticated FLAC APIs | Reference only |
| **New BitChord Addons** (`grayguava/addon`, `nyxcatalyst/independent-bitchord-addon.`, `emperorgosu21-coder/archive-lossless`, `abdoprogrammer2011/bitchord-quran-addon`) | Open-audio addons confirm **Internet Archive**, **Musopen**, and **Wikimedia Commons** as the reliable credential-free FLAC pillars | Musopen 24-bit integrated |

