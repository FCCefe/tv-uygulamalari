# TV Uygulamaları

Samsung Tizen TV / Smart Monitor (Tizen 9) için yazdığım uygulamalar. [AeroTizen](https://github.com/FCCefe/AeroTizen) ana ekranında kullanılıyor.

| Klasör | Uygulama | Ne yapar |
|---|---|---|
| `Galeri/` | **Galeri** | Dünyaca ünlü 24 tabloyu tam ekran, rastgele çerçevelerle (yaldız, barok, ceviz, meşe, gümüş, siyah, beyaz, tuval) gösterir. Sağ/Sol: tablo değiştir · Yukarı/Aşağı: etiket · OK: otomatik geçiş · Geri: çıkış |
| `TVLink/` | **TV** | Türkiye'nin popüler 20 kanalını (iptv-org açık listesi) liquid glass kutucuklarla listeler. OK: izle · Sarı: favori · CH ▲▼: kanal değiştir · Geri: listeye dön |
| `WindowSwap/` | **WindowSwap** | window-swap.com'u Samsung tarayıcısında açar. |

Tablo görselleri Wikipedia / Wikimedia Commons'tan (kamu malı eserler) çalışma anında alınır.

## Kurulum (Windows)

TV'de Geliştirici Modu açık ve Host PC IP bu bilgisayarın IP'si olmalı. AeroTizen CLI ile:

```powershell
& "C:\Projeler\aerotizen-cli\aerotizen.exe" --tv 192.168.1.2 install C:\Projeler\tv-uygulamalari\Galeri
& "C:\Projeler\aerotizen-cli\aerotizen.exe" --tv 192.168.1.2 install C:\Projeler\tv-uygulamalari\TVLink
& "C:\Projeler\aerotizen-cli\aerotizen.exe" --tv 192.168.1.2 install C:\Projeler\tv-uygulamalari\WindowSwap
```

Sonra AeroTizen'de **All apps** → uygulama → **OK basılı tut** → Home'a ekle.
