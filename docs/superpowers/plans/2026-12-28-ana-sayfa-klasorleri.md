# Ana sayfa klasörleri: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Üç dildeki ana sayfanın bölümlerini cam klasörlere koymak ve dönen logolu İşlerim bölümünü eklemek.

**Architecture:** `index.html` klasörlerin iskeletini taşır; `tools/home-folders.js` içeriği dile göre üretir, `build.js` yerine koyar. Açık klasör adres çubuğundaki `#...` ile belirlenir: betiksiz `:target`, betikle `is-open`.

**Tech Stack:** Node derlemesi (`build.js`), düz CSS ve JS. Yeni bağımlılık yok.

**Spec:** `docs/superpowers/specs/2026-12-28-ana-sayfa-klasorleri-design.md`

## Global Constraints

- Klasör sırası: work, blog, about, contact. Menü sırası: home, work, about, blog, contact.
- Dönüş: 7 sn'de bir tur, tur 1,4 sn, logolar arası 0,45 sn. Ayna görüntüsü yok, başlayan dönüş öne bakarak biter.
- Logo köşesi yüzde 18, klasörde ve listede aynı.
- Uzun tire yok, satır içi olay kodu yok, Türkçe "siz", Almanca "du".
- Commit ve push yok; kullanıcı isteyince yapılır.

## Review Focus

- Başka sayfadan `index-tr.html#contact` ile gelmek: klasör açık gelir ve görünür yerde durur (Görev 4).
- Geri tuşu: klasörü kapatır; yazıdan geri dönünce Yazılarım açık bulunur (Görev 4).
- Telefonda açık menüden bölüme gitmek: menü kapanır, klasör açılır (Görev 4).
- Betik yüklenmezse: klasöre basınca içerik yine açılır (Görev 3 ve 4).
- Derlemeyi iki kez çalıştırmak: dosyalar aynı kalır (Görev 1).

### Görev 1: Veri, içerik ve iskelet

**Files:** Create `tools/home-folders.js`, `img/works/*.webp` (7). Modify `index.html`, `build.js`, `tools/audit-check.js`.

**Interfaces:** Produces `WORKS: {slug, name, links: [label, url][]}[]`, `FOLDERS: string[]`, `renderShapes(): string`, `renderFolder(id, lang, {posts, dims}): string`, `renderWorks(lang): string`, `noteText(lang): {stop, start}`.

- [x] Denetimleri yaz: `Folders` (üç ana sayfada dört klasör, her biri var olan bölüme gider), `Folders2` (yazı ve iş sayısı gerçek sayıyla aynı), `Works` (yedi iş, bağlantılar tasarımdaki adreslerle birebir), `Works2` (logolar var, ölçüleri yazılı), `Folders3` (durdurma düğmeleri var), `Script` (`folders.min.js` yalnızca ana sayfalarda, bir kez).
- [x] `node tools/audit-check.js` çalıştır, yeni denetimlerin kaldığını gör.
- [x] İçeriği üret, `renderHomeFolders()` adımını `renderHomeHeader()` sonrasına ekle, derle, denetimlerin geçtiğini gör.
- [x] İkinci derlemeden sonra dosyaların aynı kaldığını gör.

### Görev 2: Menü

**Files:** Modify `build.js` (`normaliseNavigation`), `tools/audit-check.js`.

- [x] `Nav2` denetimini yaz: her sayfada kendi dilinin `#work` bağlantısı var. Kaldığını gör.
- [x] `SECTIONS` ve `LABELS` içine Work / İşler / Projekte ekle, derle, geçtiğini gör.

### Görev 3: Görünüm

**Files:** Modify `css/style.css` (dosya sonundaki düzenleme katmanı), `build.js` (`HOME_BAND_SIZES`).

- [x] Cam klasör, açılan bölüm, işler listesi, yan yana başlık ve altbilgi yerleşimi.
- [x] 320, 375, 768, 992, 1280, 1920 px; açık ve koyu; üç dil: taşma ve üst üste binme yok, klasör yazılarının kontrastı en az 4,5.

### Görev 4: Davranış

**Files:** Create `js/folders.js`. Modify `js/main.js` (scrollspy kalkar, menüdeki açık bölümü `folders.js` işaretler).

- [x] Tarayıcı testi yaz: aç, kapat, tek açık, geri tuşu, adresle geliş, telefon menüsü, klavye, durdur, az hareket, Android bağlantısı, betiksiz kullanım. Kaldığını gör.
- [x] `js/folders.js` yaz, derle, testlerin geçtiğini gör.

### Görev 5: Son kontrol

- [x] Denetimler, tüm sayfalar, Safari motoru; `dist/` denemesini kaldır, notları güncelle.
