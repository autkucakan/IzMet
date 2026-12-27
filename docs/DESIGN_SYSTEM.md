# Tasarım sistemi

Belirteçlerin tek kaynağı `frontend/tailwind.config.js`, ortak sınıflar `frontend/src/index.css` dosyasıdır.
Tailwind'in varsayılan renk, köşe ve gölge paleti kaldırılmıştır; sistem dışı değer derlenmez.

## Renk
`navy` ana eylem ve kenar çubuğu, `blue` bağlantı ve odak, `ground`/`paper` zemin, `rule` çizgiler, `ink` metin.
Durum renkleri: `within` (uygun), `borderline` (dikkat), `out` (hata, gecikme). Renk tek başına anlam taşımaz;
yanında metin bulunur.

## Yazı ve ikon
DM Sans ve Material Symbols, npm paketlerinden derlemeye eklenir. İkon yalnız eylem ve gezinmede kullanılır.
Gövde 14px, başlık 22px, bölüm başlığı 15px. Sayılar `num` sınıfıyla hizalı yazılır.

## Ölçü
Denetim yüksekliği masaüstünde 36px, dokunmatikte 44px. Köşe: denetim 3px, pencere 6px. Gölge yalnız yüzen öğelerde.

## Kabuk
Masaüstünde 208px etiketli kenar çubuğu; telefonda üst çubuk, alt sekmeler ve "Diğer" paneli.

## Sayfa kalıbı
Başlık ve ana eylem, arama/süzgeç satırı, çizgili tablo (`report-table`, işlemler sütunu sağa sabit), sayfalama.
Süzgeçler adres çubuğunda tutulur. Ekleme ve düzenleme `FormModal`, geri alınamaz işlem `ConfirmDialog` ile yapılır.
Sonuç bildirimi toast ile verilir; form hatası formun içinde gösterilir.

## Genel arama
Ctrl/⌘+K veya "/". Sayfalar, cihazlar, firmalar ve yetkililer aranır. Uygulamadaki tek cam yüzeydir.
