# HAFIZH RESIDENTIAL PROXY CHECKER — ProxyCheck v3

## Menjalankan
1. Install Node.js 18 atau lebih baru.
2. Ekstrak ZIP dan buka terminal di folder project.
3. Jalankan `npm install`.
4. Salin `.env.example` menjadi `.env`.
5. Masukkan API key pengganti ProxyCheck ke `.env`.
6. Jalankan `npm start`.
7. Buka `http://localhost:3000`.

## Environment
`PROXYCHECK_API_KEY=...`

Jangan letakkan API key di file `public/` atau JavaScript browser. Simpan hanya di `.env` pada server/hosting.

## Provider
- ipwho.is: IP publik dan geolokasi perkiraan.
- proxycheck.io v3: network allocation, ASN, provider, serta deteksi proxy/VPN/hosting sesuai data yang tersedia.

## Catatan akurasi
- Lokasi IP bersifat perkiraan, bukan lokasi rumah/perangkat yang tepat.
- Residential/Hosting/Wireless diturunkan dari `network.type` ProxyCheck v3.
- Proxy/VPN/Hosting memakai nilai deteksi provider jika tersedia.
- Residential allocation tidak otomatis berarti residential proxy. Nilai yang tidak diberikan provider tetap `N/A`.
- Paket Free ProxyCheck terdaftar menyediakan 1.000 query/hari menurut dokumentasi provider; setiap alamat yang diperiksa menggunakan satu query.
- Endpoint memakai `tag=0` agar query tidak ditambahkan ke log deteksi positif.
- Backend memvalidasi input sebagai IP publik dan memberi rate limit dasar.

## Deploy
Deploy Node.js server ke hosting yang mendukung Node 18+, atur `PROXYCHECK_API_KEY` sebagai environment secret, lalu aktifkan HTTPS. Jangan commit file `.env` ke Git.
