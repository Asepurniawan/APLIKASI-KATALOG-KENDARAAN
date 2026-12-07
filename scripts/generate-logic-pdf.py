from pathlib import Path
import textwrap


PAGE_WIDTH = 595
PAGE_HEIGHT = 842
MARGIN = 48
OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "alur-logika-katalog-kendaraan.pdf"
commands = []


def color(red, green, blue):
    commands.append(f"{red:.3f} {green:.3f} {blue:.3f} rg")


def text(x, top, value, size=10, font="F1", fill=(0.10, 0.16, 0.25)):
    color(*fill)
    baseline = PAGE_HEIGHT - top - size
    safe = value.encode("cp1252", "replace").decode("cp1252")
    safe = safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    commands.append(
        f"BT /{font} {size} Tf 1 0 0 1 {x:.1f} {baseline:.1f} Tm ({safe}) Tj ET"
    )


def rect(x, top, width, height, fill, stroke=None):
    bottom = PAGE_HEIGHT - top - height
    color(*fill)
    if stroke:
        commands.append(
            f"{stroke[0]:.3f} {stroke[1]:.3f} {stroke[2]:.3f} RG "
            f"{x} {bottom} {width} {height} re B"
        )
    else:
        commands.append(f"{x} {bottom} {width} {height} re f")


def line(x1, top1, x2, top2, stroke=(0.72, 0.79, 0.88), width=1):
    commands.append(
        f"{stroke[0]:.3f} {stroke[1]:.3f} {stroke[2]:.3f} RG {width} w "
        f"{x1} {PAGE_HEIGHT - top1} m {x2} {PAGE_HEIGHT - top2} l S"
    )


def wrapped(value, width, size):
    columns = max(20, int(width / (size * 0.51)))
    return textwrap.wrap(value, width=columns, break_long_words=False)


def paragraph(value, x, top, width, size=10, fill=(0.23, 0.30, 0.39), leading=None):
    leading = leading or size * 1.48
    lines = wrapped(value, width, size)
    for offset, row in enumerate(lines):
        text(x, top + offset * leading, row, size=size, fill=fill)
    return top + len(lines) * leading


def bullet(value, x, top, width, size=9.5):
    text(x, top, "-", size=size, font="F2", fill=(0.10, 0.39, 0.78))
    return paragraph(value, x + 15, top, width - 15, size=size) + 5


def section(title, body, top, code=None):
    text(MARGIN, top, title, size=12, font="F2", fill=(0.10, 0.30, 0.60))
    top += 22
    for item in body:
        top = bullet(item, MARGIN + 4, top, PAGE_WIDTH - MARGIN * 2 - 8)
    if code:
        top += 3
        code_height = len(code) * 13 + 18
        rect(MARGIN, top, PAGE_WIDTH - MARGIN * 2, code_height, (0.95, 0.97, 0.99))
        for index, row in enumerate(code):
            text(MARGIN + 12, top + 9 + index * 13, row, size=8, font="F3")
        top += code_height
    return top + 11


def page_start(title, subtitle, number):
    global commands
    commands = []
    rect(0, 0, PAGE_WIDTH, 8, (0.10, 0.39, 0.78))
    text(MARGIN, 25, "HANTU CAR  /  DOKUMENTASI IMPLEMENTASI", size=8, font="F2",
         fill=(0.38, 0.47, 0.59))
    text(MARGIN, 55, title, size=21, font="F2", fill=(0.06, 0.14, 0.25))
    paragraph(subtitle, MARGIN, 86, PAGE_WIDTH - MARGIN * 2, size=10,
              fill=(0.36, 0.43, 0.53))
    line(MARGIN, 116, PAGE_WIDTH - MARGIN, 116)
    line(MARGIN, 805, PAGE_WIDTH - MARGIN, 805)
    text(MARGIN, 814, "ALUR LOGIKA KODE  |  EXPO DEVICE ACCESS", size=8, fill=(0.42, 0.49, 0.58))
    text(PAGE_WIDTH - MARGIN - 36, 814, f"{number} / 9", size=8,
         fill=(0.42, 0.49, 0.58))
    return 137


def flow_box(x, top, width, label, detail):
    rect(x, top, width, 66, (0.94, 0.97, 1.0), stroke=(0.77, 0.84, 0.93))
    text(x + 10, top + 10, label, size=9, font="F2", fill=(0.08, 0.28, 0.54))
    for index, row in enumerate(wrapped(detail, width - 20, 8)):
        text(x + 10, top + 29 + index * 11, row, size=8, fill=(0.23, 0.30, 0.39))


def callout(value, x, top, width, height, fill=(1.0, 0.97, 0.86), stroke=(0.92, 0.80, 0.45)):
    rect(x, top, width, height, fill, stroke=stroke)
    paragraph(value, x + 14, top + 12, width - 28, size=9, leading=13)
    return top + height


def build_pages():
    pages = []

    commands.clear()
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, (0.975, 0.985, 0.998))
    rect(0, 0, PAGE_WIDTH, 12, (0.10, 0.39, 0.78))
    text(55, 74, "CATATAN TEKNIS & ALUR IMPLEMENTASI", size=11, font="F2",
         fill=(0.10, 0.39, 0.78))
    text(55, 119, "Katalog Kendaraan", size=31, font="F2",
         fill=(0.06, 0.14, 0.25))
    text(55, 160, "Hantu Car | Expo Router + Supabase", size=15,
         fill=(0.30, 0.38, 0.49))
    paragraph(
        "Dokumen ini berisi catatan tentang jalannya aplikasi saat ini. "
        "Tujuannya supaya tim pengembang dan penguji dapat mengikuti alur "
        "masuk, pemuatan katalog, penggunaan detail kendaraan, pengingat, "
        "serta permintaan pengantaran dari awal sampai tersimpan.",
        55, 216, 440, size=12, leading=19, fill=(0.20, 0.28, 0.39),
    )
    rect(55, 330, 485, 164, (1, 1, 1), stroke=(0.83, 0.88, 0.94))
    text(75, 350, "PENGAKSESAN FITUR PERANGKAT", size=10, font="F2",
         fill=(0.10, 0.39, 0.78))
    text(75, 380, "SecureStore", size=13, font="F2")
    text(250, 380, "Menyimpan sesi pada Android dan iOS", size=10)
    text(75, 412, "Haptics", size=13, font="F2")
    text(250, 412, "Memberi getaran ringan pada pilihan", size=10)
    text(75, 444, "Notifications", size=13, font="F2")
    text(250, 444, "Menjadwalkan pengingat lokal", size=10)
    text(75, 476, "Location", size=13, font="F2")
    text(250, 476, "Membaca lokasi saat tombol dipilih", size=10)
    text(55, 510, "Yang dibahas", size=12, font="F2",
         fill=(0.10, 0.30, 0.60))
    for index, item in enumerate([
        "Delapan bagian utama dari struktur aplikasi sampai proses verifikasi.",
        "Implementasi yang ada di src/app dan src/lib, tanpa asumsi fitur tambahan.",
        "Perbedaan yang diharapkan pada web, Android, dan iOS.",
    ]):
        bullet(item, 60, 540 + index * 29, 470, size=10)
    line(55, 785, 540, 785)
    text(55, 798, "Ringkasan teknis untuk pengembangan dan demonstrasi.", size=8,
         fill=(0.42, 0.49, 0.58))
    pages.append(commands[:])

    top = page_start(
        "1. Arsitektur aplikasi",
        "Aplikasi dimulai dari root layout. Di situ, sesi dibaca dan status login "
        "dipakai untuk memilih halaman mana yang boleh dibuka pengguna.",
        2,
    )
    boxes = [
        (48, "Root layout", "AuthProvider + penjaga rute"),
        (220, "AuthContext", "Memulihkan sesi; sign in/out"),
        (392, "Layar", "Login, katalog, dashboard"),
    ]
    for x, label, detail in boxes:
        flow_box(x, top + 12, 150, label, detail)
    line(198, top + 45, 217, top + 45, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 45, 389, top + 45, stroke=(0.10, 0.39, 0.78), width=2)
    top += 100
    top = section("Bagaimana alur berjalan", [
        "src/app/_layout.tsx membungkus seluruh layar dengan AuthProvider. Provider juga memantau apakah proses pembacaan sesi masih berjalan.",
        "Selama pengecekan awal, aplikasi menampilkan indikator. Setelah selesai, pengguna yang belum login dapat membuka login atau register.",
        "Katalog dan dashboard bersifat privat. Jika sesi tidak ada, penjaga rute mengarahkan pengguna ke /login.",
        "src/contexts/AuthContext.tsx menjadi tempat tunggal untuk signUp, signIn, signOut, session, user, dan isLoading.",
        "Klien Supabase dibuat sekali oleh src/lib/supabase.ts dan menggunakan authStorage agar sesi dapat dipulihkan.",
    ], top)
    section("Kenapa ditulis begitu", [
        "Layar tidak perlu mengelola token sendiri. Semua perubahan status login diterima dari konteks yang sama.",
        "Dengan pola ini, tindakan keluar pada dashboard dan aturan akses rute tidak saling bertentangan.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "2. Login dan status sesi",
        "Input diperiksa lebih dulu di layar login. Baru setelah lolos, aplikasi mengirim "
        "permintaan masuk ke Supabase.",
        3,
    )
    steps = [
        (48, "Input", "Email + password"),
        (220, "Validasi", "Format email; panjang sandi"),
        (392, "Supabase", "signInWithPassword"),
    ]
    for x, label, detail in steps:
        flow_box(x, top + 4, 150, label, detail)
    line(198, top + 37, 217, top + 37, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 37, 389, top + 37, stroke=(0.10, 0.39, 0.78), width=2)
    top += 93
    top = section("Ketika masuk berhasil", [
        "src/app/login.tsx menghapus spasi pada email, lalu memeriksa format email dan password minimal 6 karakter.",
        "Jika lolos, tombol masuk menampilkan loading dan memanggil signIn dari AuthContext.",
        "AuthContext menjalankan supabase.auth.signInWithPassword. Pesan kesalahan dikembalikan ke layar agar mudah dibaca.",
        "onAuthStateChange memperbarui session. Penjaga rute kemudian mengarahkan pengguna ke halaman katalog (/).",
    ], top)
    top = section("Ketika masuk gagal atau pengguna keluar", [
        "Email atau password yang tidak memenuhi aturan dihentikan sebelum permintaan dikirim.",
        "Kredensial salah dan gangguan jaringan tetap ditampilkan di formulir. Status loading selalu selesai melalui finally.",
        "signOut menghapus sesi melalui Supabase. Setelah berhasil, pengguna dipindahkan ke /login.",
    ], top)
    section("Pada pembukaan aplikasi", [
        "getSession mengambil sesi yang tersimpan. Perubahan status autentikasi dipantau selama provider aktif.",
        "Listener dibersihkan saat provider dilepas. Pengecekan isMounted menghindari pembaruan state setelah komponen tidak aktif.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "3. Penyimpanan aman sesi",
        "Supabase menyimpan dan membaca sesi lewat authStorage. Cara penyimpanannya "
        "disesuaikan dengan platform yang sedang menjalankan aplikasi.",
        4,
    )
    flow_box(65, top + 8, 205, "Platform web", "localStorage: get, set, remove")
    flow_box(325, top + 8, 205, "Android / iOS", "expo-secure-store")
    line(270, top + 41, 322, top + 41)
    top += 96
    top = section("Cara authStorage bekerja", [
        "src/lib/secureStorage.ts memakai localStorage pada web. Pada Android dan iOS, getItem serta setItem memakai SecureStore.",
        "Nilai sesi yang panjang dipotong menjadi beberapa bagian agar lebih kecil. Sebuah manifest mencatat jumlah potongan yang dibutuhkan.",
        "Saat dibaca, potongan digabung sesuai urutannya. Jika satu bagian hilang, data yang tersisa dibersihkan agar aplikasi tidak memakai sesi setengah lengkap.",
        "Nilai lama dihapus sebelum nilai baru ditulis. Nilai besar disimpan bertahap, lalu manifest ditulis sebagai penanda akhir.",
        "Pada native, data disimpan menggunakan WHEN_UNLOCKED_THIS_DEVICE_ONLY sehingga hanya dapat dipakai saat perangkat terbuka.",
    ], top)
    section("Hal yang perlu diingat", [
        "Web memakai localStorage, bukan SecureStore. Jangan menganggap browser mempunyai perlindungan Kriptografi yang sama dengan aplikasi native.",
        "Batas dan kegagalan penyimpanan dapat bergantung pada OS. Pemecahan data membantu, tetapi tidak menjamin operasi native selalu berhasil.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "4. Pemuatan katalog",
        "Daftar kendaraan dimuat bertahap. Pencarian ditunda sebentar, filter kategori "
        "membatasi hasil, dan halaman berikutnya diminta saat pengguna menggulir.",
        5,
    )
    flow_box(48, top + 6, 150, "Input berubah", "Search / kategori")
    flow_box(220, top + 6, 150, "Debounce", "Tunggu 250 ms")
    flow_box(392, top + 6, 150, "Query", "Supabase + range")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Saat pencarian atau filter berubah", [
        "src/app/index.tsx menunggu 250 ms sebelum memulai permintaan. Timer lama dibatalkan supaya ketikan cepat tidak menimbulkan banyak query.",
        "Setiap pencarian baru dimulai dari offset 0. Query dipilah berdasarkan nama atau merek, lalu dapat dipersempit berdasarkan kategori.",
        "Supabase meminta hingga 40 baris sekaligus dan mengembalikan jumlah total, sehingga aplikasi tahu kapan daftar sudah habis.",
        "Setiap baris dipetakan ke bentuk Vehicle: id, nama, merek, tipe, harga, deskripsi, dan alamat gambar.",
        "Pemuatan pertama mengganti daftar. Pemuatan lanjutan menambahkan kendaraan baru ke daftar yang sudah ada.",
    ], top)
    top = section("Saat daftar dimuat atau gagal", [
        "FlatList meminta halaman berikut saat pengguna mendekati bagian akhir. Offset baru dihitung dari jumlah kendaraan yang sudah masuk.",
        "Pemuatan lanjutan tidak dijalankan dua kali bersamaan atau melewati totalVehicles.",
        "Respons lama diabaikan jika pengguna sudah mengubah pencarian. Ini menghindari kendaraan dari pencarian lama masuk ke hasil baru.",
        "Indikator awal dan indikator muat berikutnya dipisahkan. Jika tidak ada hasil, aplikasi menampilkan pesan kosong setelah loading selesai.",
        "Jika Supabase mengembalikan error, pengguna melihat pesan gagal mengambil data. Setelah proses selesai, indikator tetap dimatikan.",
    ], top)
    section("Pilihan teknis", [
        "Debounce dipakai supaya pencarian terasa halus, bukan supaya hasil disembunyikan.",
        "Ukuran 40 kendaraan per halaman menjadi keseimbangan antara respons backend dan penggunaan memori.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "5. Detail kendaraan dan haptics",
        "Pilihan filter dan pembukaan detail memberi getaran ringan pada perangkat yang mendukung. "
        "Getaran ini bersifat tambahan, bukan bagian dari aturan pencarian.",
        6,
    )
    flow_box(48, top + 6, 150, "Pilih filter", "Set selectedType")
    flow_box(220, top + 6, 150, "Feedback", "selectionAsync()")
    flow_box(392, top + 6, 150, "Perbarui", "Query katalog")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Cara detail dibuka", [
        "Lihat detail mengirim vehicleId sebagai parameter rute. useLocalSearchParams membaca parameter tersebut.",
        "Jika kendaraan ada dalam daftar yang sudah dimuat, halaman menampilkan foto, merek, tipe, deskripsi, harga, pengingat, dan tombol beli.",
        "Tanpa parameter detail, halaman kembali menampilkan katalog. Tombol kembali memakai router.back(); jika tidak ada riwayat, aplikasi menuju /.",
    ], top)
    top = section("Umpan balik pada perangkat", [
        "expo-haptics dipakai untuk getaran pilihan. Fungsi playSelectionFeedback memanggil Haptics.selectionAsync.",
        "Kalau getaran gagal, kegagalannya dicatat ke console tetapi katalog dan navigasi tetap berjalan.",
        "expo-secure-store dipakai untuk sesi native dan tercatat pada konfigurasi aplikasi.",
        "Pengingat lokal dibahas pada halaman berikutnya.",
    ], top)
    section("Perbedaan perangkat", [
        "Getaran dapat tersedia pada Android, iOS, dan web. Jenis getaran dan kemampuannya bergantung pada hardware serta pengaturan pengguna.",
        "Desain tetap harus bekerja tanpa getaran. Ini alasan kegagalan Haptics tidak boleh memutus alur navigasi.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "6. Pengingat kendaraan",
        "Pengguna dapat memilih satu dari tiga jeda pengingat untuk kendaraan yang sedang dibuka.",
        7,
    )
    flow_box(48, top + 6, 150, "Pilih jeda", "1 jam / besok / 3 hari")
    flow_box(220, top + 6, 150, "Izin", "Android / iOS")
    flow_box(392, top + 6, 150, "Jadwalkan", "Notifikasi lokal")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Alur pada detail kendaraan", [
        "Pengguna memilih pengingat 1 jam, besok, atau 3 hari.",
        "Aplikasi meminta izin notifikasi ketika diperlukan. Jika izin ditolak, jadwal tidak dibuat dan layar menampilkan pesan.",
        "Pada Android, notification channel disiapkan sebelum notifikasi dijadwalkan.",
        "src/lib/vehicleReminders.ts memanggil scheduleNotificationAsync. Isi notifikasi memakai nama kendaraan dan trigger berdasarkan jeda yang dipilih.",
        "Handler global di src/app/_layout.tsx mengatur notifikasi agar dapat tampil sebagai banner saat aplikasi terbuka.",
    ], top)
    section("Yang perlu diketahui", [
        "Pengingat ini lokal dan tidak dikirim melalui server. Belum ada booking, pesan ke dealer, atau sinkronisasi pengingat antarperangkat.",
        "Android dan iOS mendukung alur ini. Pada web, layar menyatakan bahwa pengingat belum didukung.",
        "Izin dapat dicabut dari pengaturan sistem. Expo Go dapat dipakai untuk pengujian notifikasi lokal.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "7. Lokasi dan pengantaran",
        "Pembeli memilih lokasi tujuan, dapat mengubah alamat hasil geocoding, lalu mengirim permintaan "
        "pengantaran ke Supabase.",
        8,
    )
    flow_box(48, top + 6, 150, "Izin saat dipilih", "Foreground saja")
    flow_box(220, top + 6, 150, "Koordinat", "GPS + reverse geocode")
    flow_box(392, top + 6, 150, "Permintaan", "Alamat + koordinat")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Saat lokasi dipilih", [
        "Tombol Gunakan lokasi saya meminta izin foreground di saat pembeli menekan tombol. Aplikasi tidak meminta lokasi latar belakang.",
        "getCurrentPositionAsync mengambil koordinat dengan akurasi Balanced. reverseGeocodeAsync mencoba mengubahnya menjadi alamat yang mudah dibaca.",
        "Alamat tetap dapat diedit untuk menambahkan nomor rumah atau patokan. Kalau izin atau geocoding gagal, pembeli dapat mengetik alamat secara manual.",
        "Sebelum kirim ditekan, pengguna wajib mencentang persetujuan bahwa alamat dan koordinat dipakai untuk pengantaran.",
    ], top)
    top = section("Data yang dikirim", [
        "Checkout menyimpan user_id, vehicle_id, alamat, koordinat yang bersifat opsional, dan status pending ke public.delivery_orders.",
        "RLS membatasi SELECT dan INSERT pada baris milik pengguna yang sedang login. Koordinat juga diperiksa agar lintang dan bujur berada dalam rentang yang sah.",
        "Migrasi supabase/migrations/20261204201500_create_delivery_orders.sql perlu dijalankan di proyek Supabase sebelum checkout dipakai.",
        "Catatan: ini permintaan pengantaran, bukan transaksi berbayar. Konfirmasi dealer, pelacakan, dan perubahan status dealer belum tersedia.",
    ], top)
    section("Batasan dan privasi", [
        "Lokasi dibaca setelah tindakan pengguna, bukan terus-menerus di latar belakang.",
        "Web membutuhkan izin browser dan secure context. Akurasi bergantung pada perangkat serta ketersediaan layanan lokasi.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "8. Checklist verifikasi",
        "Langkah demonstrasi dan batasan agar alur dapat diuji dengan aman di browser dan perangkat.",
        9,
    )
    top = section("Urutan demo yang disarankan", [
        "Konfigurasi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY, lalu jalankan npx expo start.",
        "Masuk memakai akun yang valid. Periksa apakah indikator berhenti dan katalog terbuka. Keluar, lalu pastikan aplikasi kembali ke login.",
        "Ubah pencarian dan kategori. Cermati loading, jumlah hasil, kartu kendaraan, dan pesan kosong.",
        "Tekan Lihat detail lalu kembali. Pada perangkat yang mendukung, coba getaran saat memilih filter atau detail.",
        "Di Android atau iOS, pilih waktu pengingat, izinkan notifikasi, lalu periksa jadwal pada sistem.",
        "Buka Beli pada detail kendaraan. Izinkan lokasi, koreksi alamat bila perlu, setujui penggunaan data, lalu kirim permintaan.",
        "Gulir daftar untuk memuat baris berikutnya. Coba juga kondisi backend tidak tersedia.",
    ], top)
    top = section("Pemeriksaan sebelum presentasi", [
        "Jalankan npm run lint untuk menemukan masalah aturan kode.",
        "Jalankan npx tsc --noEmit sebagai pemeriksaan tambahan untuk TypeScript.",
        "Gunakan npx expo install saat memasang atau memperbarui paket native.",
    ], top)
    section("Catatan akhir", [
        "Tanpa konfigurasi Supabase yang benar, sesi dan katalog tidak dapat diuji.",
        "Perilaku SecureStore pada Keychain atau Keystore tidak sepenuhnya dapat disimulasikan di browser.",
        "Dokumen ini menggambarkan implementasi saat ini. Sebagian kemampuan perangkat dapat berubah sesuai versi OS, izin pengguna, dan dukungan Expo.",
    ], top)
    pages.append(commands[:])
    return pages


def make_pdf(pages):
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids ["
        + b" ".join(f"{6 + index * 2} 0 R".encode("ascii") for index in range(len(pages)))
        + f"] /Count {len(pages)} >>".encode("ascii"),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
    ]
    for index, page_commands in enumerate(pages):
        page_id = 6 + index * 2
        content_id = page_id + 1
        stream = "\n".join(page_commands).encode("cp1252", "replace")
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> "
            f"/Contents {content_id} 0 R >>".encode("ascii")
        )
        objects.append(
            f"<< /Length {len(stream)} >>\nstream\n".encode("ascii")
            + stream
            + b"\nendstream"
        )

    pdf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for number, item in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf.extend(f"{number} 0 obj\n".encode("ascii"))
        pdf.extend(item)
        pdf.extend(b"\nendobj\n")
    xref_offset = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        pdf.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R "
        f"/Info << /Title (Alur Logika Katalog Kendaraan) "
        f"/Author (Hantu Car) >> >>\nstartxref\n{xref_offset}\n%%EOF\n".encode("ascii")
    )
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_bytes(pdf)


if __name__ == "__main__":
    make_pdf(build_pages())
    print(f"Generated {OUTPUT}")
