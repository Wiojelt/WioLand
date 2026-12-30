<div align="center">

<img src="logo.svg" width="130" alt="⚡ Wiochord Lossless ⚡">

# ⚡ Wiochord Lossless ⚡

Multi-catalog Lossless, Hi-Res, and Open Audio modules for BitChord & Dial with automatic failover (`v1.8.0`).

**[Manifest URL](https://raw.githubusercontent.com/Wiojelt/WioLand/main/bitchord/manifest.json)** · **[Website](https://wiojelt.github.io/#bitchord)** · **[Source Research](SOURCES_RESEARCH.md)** · **[BitChord](https://github.com/kushagrasinghx/BitChord)**

</div>

## Installation

1. Remove any older Wioland source, if installed.
2. In BitChord or Dial, open **Settings → Sources → Add an addon**.
3. Paste the manifest URL below and save. Detected as a module index.

```text
https://raw.githubusercontent.com/Wiojelt/WioLand/main/bitchord/manifest.json
```

## Sources (v1.8.0 · 9 Doğrulanmış Canlı Modül)

1. **⚡ Wiochord Lossless ⚡** `~600ms` — Sıralı otomatik failover: PencariMusic Hi-Res → KHInsider OST FLAC → Musopen 24-bit FLAC → Wikimedia FLAC → Archive FLAC → Audius 320 → HearThis.at
2. **PencariMusic Hi-Res 24-bit** `~600ms` — 24-bit 96kHz / 192kHz master FLAC (otomatik yeniden deneme destekli)
3. **KHInsider OST FLAC** `~700ms` — Oyun & anime soundtrack gerçek `fLaC` arşivi (`khinsider.squid.wtf`, HTTP 206 doğrulandı)
4. **Musopen 24-bit FLAC** `~550ms` — 71 stüdyo master 24-bit kamu malı klasik FLAC (`archive.org`, HTTP 206 `fLaC` doğrulandı)
5. **Wikimedia Commons FLAC** `~500ms` — Açık kaynak & Musopen kamu malı gerçek `fLaC` kayıtları (HTTP 206 doğrulandı)
6. **Radio-Browser FLAC** `~480ms` — Açık topluluk canlı FLAC radyoları (`de1.api.radio-browser.info`, HTTP 206 `fLaC` doğrulandı)
7. **Internet Archive FLAC** `~800ms` — 960.000+ canlı konser ve açık FLAC arşivi
8. **Audius Open 320** `~650ms` — Merkeziyetsiz açık API, oturumsuz 320kbps MP3 akışı (HTTP 206 doğrulandı)
9. **HearThis.at Open** `~900ms` — Açık JSON API, DJ set & elektronik müzik akışı (HTTP 206 doğrulandı)

> Not: `tracks.monochrome.st` akış uç noktası Cloudflare Turnstile oturum kapısına (`HTTP 401`) geçtiği için birincil kaynaktan çıkarıldı. Detaylar: [SOURCES_RESEARCH.md](SOURCES_RESEARCH.md).

---

<div align="center">

**[Support on Kreosus](https://kreosus.com/wiojelt)**

</div>
