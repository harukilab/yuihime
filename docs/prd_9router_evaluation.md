# PRD: Evaluasi Porting 9router ke YuiHime

**Tanggal:** 2026-12-07  
**Referensi:** https://github.com/decolua/9router  
**Status:** Draft — untuk evaluasi, belum diimplementasikan

---

## 1. Latar Belakang

Pengguna mencoba `9router` (decolua) dan merasa lebih mudah dibanding mekanisme routing YuiHime saat ini. Tujuan PRD ini adalah mengevaluasi apakah konsep dari `9router` dapat diadopsi ke YuiHime tanpa melanggar batasan arsitektur (`AGENTS.md`).

---

## 2. Routing YuiHime Saat Ini

### 2.1 Mechanisme yang ada

- **Tidak ada router library** (tidak ada React Router, tidak ada history API).
- Navigasi berbasis **state `activeTab`** di `web/src/app/state.ts` (baris 101-102).
- `web/src/app/layout.tsx` — `AppLayout` merender panel berdasarkan `s.activeTab` dengan `AnimatePresence` + `motion.div`.
- `web/src/ui/tabsRegistry.ts` — `TabRegistry` menyimpan daftar tab (`stage`, `console`, `archive`, `settings`) dengan `id`, `title`, `icon`, `componentType`, `sectionId`, `subTabId`.
- `ModularSettings.tsx` — menangani `activeTab` + `selectedSection` + `selectedSubmoduleCategory` melalui event `yuihime_goto_section` pada `window`.

### 2.2 Kelemahan saat ini

- Tidak ada URL-based routing (tidak bisa share link ke tab tertentu).
- Tidak ada browser history (back/forward tidak berfungsi untuk navigasi internal).
- Tidak ada path parameters atau query params.
- Semua navigasi di-memori (`activeTab` state), tidak persist di URL.

---

## 3. Apa yang Tersedia di 9router

`9router` adalah TypeScript router ringan untuk SPA:

- Path matching deklaratif (`router.on('/path/:id', handler)`).
- Ukuran minimal (tanpa dependensi React).
- Dukungan query params dan path params.
- Dapat diintegrasikan dengan React melalui custom hook.
- Tidak memerlukan `BrowserRouter` dari React Router.

---

## 4. Rekomendasi Implementasi

### Opsi A: Adaptasi Konsep (Recommended)

Tidak mengganti seluruh sistem, tapi menambahkan **path-based navigation layer** di atas `TabRegistry` yang ada:

```
web/src/app/router.ts  (baru)
  - export const appRouter = new Router()
  - appRouter.on('/tab/:tabId', handler) → setActiveTab(tabId)
  - appRouter.on('/tab/:tabId/section/:sectionId', handler)
  - Sync activeTab ↔ URL via window.history.pushState / popstate
```

- **File baru** di `web/src/app/router.ts` (tidak mengubah `layout.tsx` atau `state.ts` secara langsung).
- `layout.tsx` tetap menggunakan `s.activeTab` — router hanya menulis ke state tersebut.
- Tidak melanggar AGENTS.md (`layout.tsx` tetap infrastructure, tidak ada feature logic di dalamnya).

### Opsi B: Ganti Sepenuhnya dengan 9router

- Install `9router` via npm.
- Ganti `TabRegistry` + `activeTab` state dengan router-driven views.
- **Risiko tinggi:** perlu mengubah `layout.tsx`, `state.ts`, `ModularSettings.tsx`, dan semua komponen yang bergantung pada `activeTab`.
- Melangguhi prinsip AGENTS.md tentang tidak mengubah infrastructure secara sembarangan.

**Saran: Pilih Opsi A.**

---

## 5. File yang Terlibat

| File | Peran | Perubahan |
|------|-------|-----------|
| `web/src/app/router.ts` | Baru — adapter 9router ke `activeTab` state | Buat baru |
| `web/src/app/state.ts` | `activeTab` + `setActiveTab` | Tidak diubah (digunakan oleh router) |
| `web/src/app/layout.tsx` | Render berdasarkan `activeTab` | Tidak diubah |
| `web/src/ui/tabsRegistry.ts` | Daftar tab | Tidak diubah |
| `web/src/ui/ModularSettings.tsx` | Navigasi section/submodule | Opsional: tambah router sync |
| `docs/ROOM_PORTING.md` | Feature doc | Tidak perlu diubah |

---

## 6. Contoh Implementasi (Opsi A)

```ts
// web/src/app/router.ts
import { createRouter } from '9router'; // asumsi API 9router
import type { AppState } from './state';

export function createAppRouter(appState: AppState) {
  const router = createRouter();

  router.on('/tab/:tabId', ({ params }) => {
    appState.setActiveTab(params.tabId as string);
  });

  router.on('/tab/:tabId/section/:sectionId', ({ params }) => {
    appState.setActiveTab(params.tabId as string);
    // dispatch custom event untuk ModularSettings
    window.dispatchEvent(new CustomEvent('yuihime_goto_section', {
      detail: { sectionId: params.sectionId }
    }));
  });

  // Sync URL saat activeTab berubah dari dalam komponen
  return router;
}
```

```tsx
// Di App.tsx atau controller, setelah inisialisasi:
useEffect(() => {
  const router = createAppRouter(s);
  router.start(); // memulai pemantauan URL
  return () => router.stop();
}, []);
```

---

## 7. Risiko & Batasan

| Risiko | Mitigasi |
|--------|----------|
| `9router` bukan dependency yang ada di `package.json` | Perlu `npm install 9router` (jika memutuskan untuk implementasi) |
| Mengubah `layout.tsx` dapat merusak UI | Opsi A tidak mengubah `layout.tsx` |
| Browser back/forward dapat menyebabkan state inconsistency | Router harus sinkronkan `activeTab` dengan `popstate` event |
| AGENTS.md: `layout.tsx` adalah infrastructure | Router diletakkan di file baru `web/src/app/router.ts`, tidak menyentuh `layout.tsx` |

---

## 8. Langkah Selanjutnya (Jika Disetujui)

1. `npm install 9router` (atau implementasi sederhana tanpa dependency eksternal).
2. Buat `web/src/app/router.ts` dengan adapter path-based.
3. Tambahkan `useEffect` di `App.tsx` atau `controller.ts` untuk memulai router.
4. Uji navigasi manual dan melalui URL (`/tab/settings`, `/tab/console`, dll.).
5. Update `UPDATE_LOG.md` dan commit.

---

## 9. Referensi

- AGENTS.md: `web/src/app/layout.tsx` adalah infrastructure; jangan put feature logic di sana.
- `web/src/ui/tabsRegistry.ts` — TabRegistry yang ada.
- `web/src/app/state.ts` — AppState dengan `activeTab`.
- https://github.com/decolua/9router — referensi router.
