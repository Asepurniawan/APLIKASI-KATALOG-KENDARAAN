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


def build_pages():
    pages = []

    commands.clear()
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, (0.975, 0.985, 0.998))
    rect(0, 0, PAGE_WIDTH, 12, (0.10, 0.39, 0.78))
    text(55, 74, "DOKUMENTASI ALUR LOGIKA", size=11, font="F2",
         fill=(0.10, 0.39, 0.78))
    text(55, 119, "Katalog Kendaraan", size=31, font="F2",
         fill=(0.06, 0.14, 0.25))
    text(55, 160, "Hantu Car  |  Expo Router + Supabase", size=15,
         fill=(0.30, 0.38, 0.49))
    paragraph(
        "Panduan ini menjelaskan jalur autentikasi, penyimpanan sesi, "
        "pemuatan katalog, navigasi detail, dan akses fitur perangkat yang "
        "digunakan dalam aplikasi.",
        55, 216, 440, size=12, leading=19, fill=(0.20, 0.28, 0.39),
    )
    rect(55, 330, 485, 164, (1, 1, 1), stroke=(0.83, 0.88, 0.94))
    text(75, 350, "PERSYARATAN DEVICE ACCESS", size=10, font="F2",
         fill=(0.10, 0.39, 0.78))
    text(75, 380, "expo-secure-store", size=13, font="F2")
    text(250, 380, "Persistensi token sesi autentikasi", size=10)
    text(75, 412, "expo-haptics", size=13, font="F2")
    text(250, 412, "Umpan balik saat filter/detail dipilih", size=10)
    text(75, 444, "expo-notifications", size=13, font="F2")
    text(250, 444, "Pengingat lokal untuk kendaraan pilihan", size=10)
    text(75, 476, "expo-location", size=13, font="F2")
    text(250, 476, "Lokasi tujuan pengantaran", size=10)
    text(55, 510, "Cakupan dokumen", size=12, font="F2",
         fill=(0.10, 0.30, 0.60))
    for index, item in enumerate([
        "9 halaman: struktur, autentikasi, storage, katalog, pengingat, dan permintaan pengantaran.",
        "Paket Expo mengikuti versi SDK aktif dan dipasang dengan expo install.",
        "Dokumen merujuk implementasi pada src/app dan src/lib.",
    ]):
        bullet(item, 60, 540 + index * 29, 470, size=10)
    line(55, 785, 540, 785)
    text(55, 798, "Ringkasan teknis untuk pengembangan dan demonstrasi.", size=8,
         fill=(0.42, 0.49, 0.58))
    pages.append(commands[:])

    top = page_start(
        "1. Arsitektur aplikasi",
        "Alur utama dimulai dari root layout, memulihkan sesi pengguna, lalu "
        "menentukan halaman yang dapat dibuka.",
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
    top = section("Urutan dan tanggung jawab", [
        "src/app/_layout.tsx membungkus layar dengan AuthProvider dan membaca session serta status loading.",
        "Sebelum sesi siap, layout menampilkan indikator. Setelah siap, rute login/register dibuka tanpa sesi; rute privat mengarah ke login.",
        "src/contexts/AuthContext.tsx menyediakan signUp, signIn, signOut, user, session, dan isLoading melalui useAuth().",
        "src/lib/supabase.ts membuat klien Supabase dan menghubungkan storage autentikasi ke authStorage.",
    ], top)
    section("Dampak untuk UI", [
        "Layar tidak mengelola token secara langsung; status login dipusatkan di context.",
        "Rute katalog dan dashboard menggunakan state autentikasi yang sama.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "2. Login dan status sesi",
        "Validasi formulir dilakukan sebelum permintaan jaringan. Hasil autentikasi diteruskan "
        "melalui listener status sesi.",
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
    top = section("Jalur berhasil", [
        "src/app/login.tsx memangkas spasi email, memeriksa pola email dan minimum 6 karakter untuk password.",
        "Jika valid, layar mengaktifkan indikator loading dan memanggil signIn dari AuthContext.",
        "AuthContext menjalankan supabase.auth.signInWithPassword; error dilempar kembali agar layar menampilkan pesan melalui getAuthErrorMessage.",
        "onAuthStateChange di AuthProvider memperbarui session. Penjaga rute kemudian mengarahkan pengguna yang sudah login ke katalog (/).",
    ], top)
    top = section("Jalur gagal dan keluar", [
        "Email/password tidak valid menghentikan permintaan sebelum Supabase dipanggil.",
        "Error jaringan/kredensial tetap ditampilkan di formulir; finally selalu mengakhiri status loading.",
        "signOut menghapus sesi melalui Supabase. Tombol keluar menampilkan status proses dan navigasi ke /login setelah berhasil.",
    ], top)
    section("Siklus sesi awal", [
        "Saat context dimuat, getSession mengambil sesi tersimpan. Listener perubahan autentikasi dipasang dan dibersihkan saat unmount.",
        "Flag isMounted mencegah pembaruan state setelah provider dilepas.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "3. Penyimpanan aman sesi",
        "Supabase menggunakan authStorage sebagai adapter key-value. Implementasi memilih penyimpanan "
        "berdasarkan platform.",
        4,
    )
    flow_box(65, top + 8, 205, "Platform web", "localStorage: get, set, remove")
    flow_box(325, top + 8, 205, "Android / iOS", "expo-secure-store")
    line(270, top + 41, 322, top + 41)
    top += 96
    top = section("Perilaku authStorage (src/lib/secureStorage.ts)", [
        "getItem membaca kunci dari localStorage di web, sedangkan native menggunakan SecureStore.getItemAsync.",
        "Nilai native yang melebihi 1.800 karakter dipecah menjadi beberapa potongan bernomor. Manifest menyimpan jumlah potongan.",
        "Saat dibaca, potongan digabung sesuai urutan. Jika sebuah potongan hilang, semua entri terkait dibersihkan dan hasil dianggap tidak tersedia.",
        "setItem menghapus nilai lama terlebih dahulu; nilai kecil disimpan langsung, nilai besar ditulis sebagai potongan dan diakhiri manifest.",
        "Nilai native menggunakan WHEN_UNLOCKED_THIS_DEVICE_ONLY. SecureStore mengenkripsi data lewat Android Keystore atau iOS Keychain.",
    ], top)
    section("Catatan platform", [
        "Implementasi web memakai localStorage dan tidak mendapat enkripsi SecureStore. Hindari menganggap proteksi native berlaku di browser.",
        "Batas ukuran storage native bergantung OS. Chunking mengurangi risiko nilai panjang ditolak, tetapi operasi native tetap dapat gagal.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "4. Pemuatan katalog",
        "Katalog memakai pencarian tertunda, filter kategori, urutan data, dan pagination berbasis offset.",
        5,
    )
    flow_box(48, top + 6, 150, "Input berubah", "Search / kategori")
    flow_box(220, top + 6, 150, "Debounce", "Tunggu 250 ms")
    flow_box(392, top + 6, 150, "Query", "Supabase + range")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Permintaan dan pemetaan data", [
        "src/app/index.tsx menjadwalkan loadVehicles dengan offset nol setelah perubahan search atau selectedType; cleanup membatalkan timer sebelumnya.",
        "Permintaan memilih kolom kendaraan dan exact count, mengurutkan berdasarkan external_id, lalu meminta range offset sampai offset + 39.",
        "Filter kategori hanya ditambahkan jika bukan Semua. Teks pencarian dipangkas dan mencocokkan name atau brand dengan ilike.",
        "Data baris dipetakan menjadi Vehicle: id, name, brand, type, harga numerik, description, dan imageUrl.",
        "Pemuatan pertama mengganti isi katalog; pemuatan berikutnya menambahkan baris ke daftar saat ini.",
    ], top)
    top = section("Pagination, loading, dan error", [
        "FlatList meminta halaman berikut ketika mendekati akhir daftar. Offset berikutnya adalah jumlah item yang sudah dimuat.",
        "Pemuatan lanjutan dihentikan jika sedang aktif atau offset telah mencapai totalVehicles. PAGE_SIZE adalah 40.",
        "Request ID mengabaikan respons lama setelah query berubah; ref mencegah halaman ganda saat scroll.",
        "State isLoadingVehicles dan isLoadingMore mengatur indikator; daftar kosong menampilkan pesan kosong setelah loading selesai.",
        "Error Supabase disampaikan sebagai pesan gagal mengambil data. finally selalu mematikan indikator yang sesuai.",
    ], top)
    section("Pencarian", [
        "Debounce menghindari request untuk setiap ketukan cepat. Filter atau pencarian baru memulai query dari offset nol.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "5. Detail kendaraan dan haptics",
        "Interaksi filter/detail memberi umpan balik sentuhan melalui Expo Haptics tanpa mengubah hasil navigasi.",
        6,
    )
    flow_box(48, top + 6, 150, "Pilih filter", "Set selectedType")
    flow_box(220, top + 6, 150, "Feedback", "selectionAsync()")
    flow_box(392, top + 6, 150, "Perbarui", "Query katalog")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Navigasi detail", [
        "Tombol Lihat detail meneruskan vehicleId ke rute katalog yang sama. useLocalSearchParams membaca parameter tersebut.",
        "Jika kendaraan ditemukan di data yang sudah dimuat, layar menampilkan foto, merek, tipe, deskripsi, harga, dan tombol kembali.",
        "Jika parameter tidak ada, layar menampilkan daftar katalog. Kembali menggunakan router.back() atau replace('/') jika tidak ada riwayat.",
    ], top)
    top = section("Pustaka Device Access", [
        "expo-haptics (~58.0.8) memberi umpan balik saat filter atau detail kendaraan dipilih.",
        "playSelectionFeedback menunggu Haptics.selectionAsync dan mencatat kegagalan ke console tanpa menghentikan navigasi.",
        "expo-secure-store (~58.0.3) digunakan oleh adapter authStorage untuk sesi native; pluginnya terdaftar di app.json.",
        "expo-notifications dijelaskan di halaman berikutnya untuk pengingat lokal di perangkat.",
    ], top)
    section("Perilaku perangkat", [
        "Haptics mendukung Android, iOS, dan web; sensasi bergantung dukungan hardware/browser dan pengaturan pengguna.",
        "Kegagalan haptics dicatat, tetapi fungsi katalog dan navigasi tetap berjalan.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "6. Pengingat kendaraan",
        "Pengguna dapat menjadwalkan pengingat lokal agar kembali melihat kendaraan atau menghubungi dealer.",
        7,
    )
    flow_box(48, top + 6, 150, "Pilih jeda", "1 jam / besok / 3 hari")
    flow_box(220, top + 6, 150, "Izin", "Android / iOS")
    flow_box(392, top + 6, 150, "Jadwalkan", "Notifikasi lokal")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Alur pengingat (src/lib/vehicleReminders.ts)", [
        "Pada halaman detail, pengguna memilih jeda pengingat 1 jam, besok, atau 3 hari.",
        "Aplikasi meminta izin notifikasi saat diperlukan. Jika izin ditolak, proses berhenti dan pesan kesalahan ditampilkan.",
        "Android menyiapkan notification channel sebelum menjadwalkan notifikasi.",
        "scheduleNotificationAsync membuat notifikasi lokal sekali jalan berisi nama kendaraan; trigger memakai jeda waktu yang dipilih.",
        "Handler global di src/app/_layout.tsx mengizinkan notifikasi tampil sebagai banner saat aplikasi sedang terbuka.",
    ], top)
    section("Batasan fitur", [
        "Pengingat hanya tersimpan di perangkat, tanpa push server dan tanpa permintaan booking ke dealer.",
        "Fitur notifikasi tersedia pada Android dan iOS; versi web menampilkan keterangan bahwa pengingat tidak didukung.",
        "Izin notifikasi dapat dikelola pengguna melalui pengaturan sistem. Expo Go mendukung notifikasi lokal.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "7. Lokasi dan pengantaran",
        "Pembeli memilih lokasi tujuan, memeriksa alamat hasil geocoding, lalu mengirim permintaan pengantaran ke Supabase.",
        8,
    )
    flow_box(48, top + 6, 150, "Izin saat dipilih", "Foreground saja")
    flow_box(220, top + 6, 150, "Koordinat", "GPS + reverse geocode")
    flow_box(392, top + 6, 150, "Permintaan", "Alamat + koordinat")
    line(198, top + 39, 217, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    line(370, top + 39, 389, top + 39, stroke=(0.10, 0.39, 0.78), width=2)
    top += 96
    top = section("Lokasi perangkat (src/app/checkout.tsx)", [
        "Tombol Gunakan lokasi saya meminta requestForegroundPermissionsAsync saat pembeli memilihnya; aplikasi tidak meminta akses lokasi latar belakang.",
        "getCurrentPositionAsync mengambil koordinat dengan akurasi Balanced, lalu reverseGeocodeAsync mengubahnya menjadi alamat yang dapat dibaca.",
        "Alamat dapat diedit agar pembeli melengkapi nomor rumah dan patokan. Jika izin atau geocoding gagal, alamat dapat diisi manual; koordinat disimpan null jika GPS tidak tersedia.",
        "Sebelum mengirim permintaan, pengguna wajib menyetujui pengiriman alamat dan koordinat untuk keperluan pengantaran.",
    ], top)
    top = section("Penyimpanan pesanan dan privasi", [
        "Checkout menyimpan user_id, vehicle_id, alamat, koordinat opsional, dan status pending pada public.delivery_orders.",
        "RLS hanya memberi pengguna akses SELECT/INSERT untuk baris dengan user_id yang sama dengan auth.uid(). Koordinat dibatasi pada rentang lintang/bujur yang valid.",
        "Jalankan supabase/migrations/20261204201500_create_delivery_orders.sql di Supabase SQL Editor sebelum checkout digunakan.",
        "Ini permintaan pengantaran untuk menunggu konfirmasi dealer, bukan transaksi berbayar. Fitur pembayaran dan perubahan status oleh dealer belum dibuat.",
    ], top)
    section("Batasan perangkat", [
        "Lokasi hanya dibaca setelah tindakan pengguna dan hanya selama aplikasi digunakan.",
        "Web memerlukan izin geolokasi browser dan secure context. Akurasi GPS bergantung perangkat dan layanan lokasi.",
    ], top)
    pages.append(commands[:])

    top = page_start(
        "8. Checklist verifikasi",
        "Langkah demonstrasi dan batasan agar alur dapat diuji dengan aman di browser dan perangkat.",
        9,
    )
    top = section("Skenario demonstrasi", [
        "Konfigurasikan EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY; mulai aplikasi dengan npx expo start.",
        "Masuk dengan kredensial valid. Pastikan indikator berakhir dan katalog terbuka; keluar lalu pastikan kembali ke login.",
        "Di katalog, ubah pencarian dan kategori. Pastikan loading, hitungan hasil, kartu kendaraan, dan pesan kosong mengikuti respons backend.",
        "Tekan Lihat detail lalu Kembali. Pada perangkat yang mendukungnya, pilih filter dan rasakan feedback haptic.",
        "Di Android/iOS, pilih waktu pengingat di detail kendaraan, izinkan notifikasi, lalu verifikasi notifikasi terjadwal di sistem.",
        "Di detail kendaraan, buka Beli dan pilih lokasi antar. Izinkan lokasi, koreksi alamat, setujui penggunaan data, lalu pastikan permintaan tersimpan dengan status pending.",
        "Muat lebih banyak baris dengan scroll. Periksa kondisi daftar berakhir dan pesan error saat backend tidak tersedia.",
    ], top)
    top = section("Pemeriksaan teknis", [
        "npm run lint memeriksa aturan kode yang sudah dikonfigurasi proyek.",
        "npx tsc --noEmit dapat dipakai untuk pemeriksaan tipe TypeScript, terpisah dari lint.",
        "Gunakan npx expo install agar versi pustaka native cocok dengan SDK aktif.",
    ], top)
    section("Batasan dan referensi", [
        "Sesi memerlukan konfigurasi Supabase. Error konfigurasi dihentikan secara eksplisit saat klien dibuat.",
        "Web menggunakan localStorage sebagai fallback adapter; SecureStore native dan perilaku Keychain/Keystore tidak dapat disimulasikan penuh di browser.",
        "Referensi: docs.expo.dev/versions/v57.0.0/sdk/location/, /sdk/notifications/, /sdk/haptics/, dan /sdk/securestore/.",
        "PDF ini mendokumentasikan alur kode aplikasi, bukan jaminan respons API atau perilaku perangkat tertentu.",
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
