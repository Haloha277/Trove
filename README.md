# Trove — Anime Studio V2 Direct Streaming Architecture

## Ekstraksi Stream Langsung via `@iamglitch404/qtme`

Anime Studio V2 mengekstrak URL stream langsung (`.m3u8` / `.mp4`) menggunakan `@iamglitch404/qtme` (`yomi.getEpisodeDetails('/watch/{anilistId}/{episode}')`) dan memutarnya secara native di browser menggunakan `hls.js` pada elemen `<video>` milik sendiri — tanpa komponen `<iframe>` pihak ketiga yang sering diblokir oleh `X-Frame-Options` atau CSP `frame-ancestors`.

- **Prioritas Format**: `server/stream-extractor.ts` memilih server dengan `type === 'm3u8'` terlebih dahulu, lalu fallback ke `type === 'mp4'` bila `.m3u8` tidak tersedia, dengan timeout 15 detik dan penanganan error `try/catch` yang mengembalikan `null` secara aman.
- **Registry Tunggal**: `server/providers/registry.ts` hanya menggunakan provider library `@iamglitch404/qtme` (tanpa konfigurasi `KUHI_API_URL` atau API wrapper eksternal `nexadev`).
- **Tautan Ephemeral**: Endpoint `/api/anime-v2/extract` memakai `Cache-Control: no-store` dan frontend mengambil ulang stream dengan `cache: 'no-store'` agar tautan kadaluarsa tidak pernah di-cache.

## Proxy Media (`/api/media-proxy`)

`/api/media-proxy` dibangun dengan `aetherly-stream-proxy` (`createStreamProxyHandler`) di server Express untuk menangani kebutuhan header khusus dan CORS saat memutar stream HLS/MP4:

- **Header Forwarding**: Mendukung parameter terenkode `?h=...` (dari `buildProxyUrl`) maupun query langsung `?url=<encoded>&referer=<encoded>&cookie=<encoded>`. Header yang diteruskan dibatasi pada `Referer`, `Origin`, `User-Agent`, dan `Cookie`.
- **Rewriting Manifest `.m3u8`**: Setiap baris segmen relatif/absolut di dalam playlist HLS otomatis ditulis ulang agar mengalir kembali melalui `/api/media-proxy` beserta bundel header yang sama.
- **Dukungan Metode**: Mendukung `GET`, `HEAD`, dan `OPTIONS` (CORS preflight), serta header `Range` untuk seeking file `.mp4`.

## Troubleshooting HTTP 403 Forbidden pada Stream

1. **Periksa Header `Referer` & `Cookie` di Proxy**: Banyak CDN video anime menolak permintaan (`HTTP 403`) jika header `Referer` atau `Cookie` sesi pemutar tidak ikut dikirim. Pastikan URL di player selalu dibangun melalui `/api/media-proxy` (via `buildProxyUrl(stream.url, stream.headers, '/api/media-proxy')` atau query `&referer=...&cookie=...`).
2. **Periksa Respons Ekstraksi**: Buka `/api/anime-v2/extract?anilistId=...&episode=...&type=sub` dan pastikan `stream.headers.Referer` terisi dari hasil `@iamglitch404/qtme`.
3. **Link Stream Kadaluarsa**: URL `.m3u8` bertoken umumnya berumur pendek; klik tombol **Muat Ulang Stream** / **Ekstrak ulang link stream** untuk mengambil tautan baru.
