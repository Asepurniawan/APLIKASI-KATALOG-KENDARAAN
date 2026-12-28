import importlib.util
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TEMPLATE_PATH = Path(__file__).with_name("generate-presentation-pdf.py")
OUTPUT = ROOT / "docs" / "presentasi-garasi-prime.pdf"

spec = importlib.util.spec_from_file_location("presentation_template", TEMPLATE_PATH)
if spec is None or spec.loader is None:
    raise RuntimeError(f"Cannot load presentation helpers from {TEMPLATE_PATH}")
template = importlib.util.module_from_spec(spec)
spec.loader.exec_module(template)

template.OUTPUT = OUTPUT
template.NAVY = (0.08, 0.09, 0.10)
template.INK = (0.12, 0.13, 0.15)
template.MUTED = (0.40, 0.42, 0.45)
template.BLUE = (0.78, 0.57, 0.22)
template.TEAL = (0.18, 0.52, 0.42)
template.PALE = (0.97, 0.96, 0.93)
template.WHITE = (1.0, 1.0, 1.0)

commands = template.commands
rect = template.rect
text = template.text
line = template.line
circle = template.circle
paragraph = template.paragraph
card = template.card
pill = template.pill
PAGE_WIDTH = template.PAGE_WIDTH
PAGE_HEIGHT = template.PAGE_HEIGHT
GOLD = template.BLUE
INK = template.INK
MUTED = template.MUTED
PALE = template.PALE
WHITE = template.WHITE
DARK = template.NAVY
GREEN = template.TEAL


def header(title, eyebrow, page):
    commands.clear()
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, PALE)
    text(54, 29, eyebrow.upper(), size=9, font="F2", fill=GOLD)
    text(54, 53, title, size=27, font="F2", fill=INK)
    line(54, 98, 906, 98)
    line(54, 505, 906, 505)
    text(54, 516, "GARASI PRIME  |  PRESENTASI APLIKASI", size=8, fill=MUTED)
    text(879, 516, f"{page:02d} / 08", size=8, font="F2", fill=MUTED)


def build_pages():
    pages = []

    commands.clear()
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, DARK)
    rect(0, 0, 13, PAGE_HEIGHT, GOLD)
    circle(858, 110, 180, (0.14, 0.15, 0.16))
    circle(858, 110, 126, (0.18, 0.18, 0.17))
    pill(
        "PRESENTASI APLIKASI",
        62,
        58,
        fill=(0.20, 0.19, 0.16),
        ink=(0.96, 0.80, 0.48),
    )
    text(62, 123, "GARASI PRIME", size=18, font="F2", fill=(0.96, 0.80, 0.48))
    text(62, 166, "Marketplace kendaraan", size=34, font="F2", fill=WHITE)
    text(62, 210, "dalam satu aplikasi.", size=34, font="F2", fill=WHITE)
    paragraph(
        "Temukan kendaraan, jelajahi showroom, dan ajukan permintaan "
        "pengantaran dengan alur yang lebih praktis.",
        64,
        280,
        440,
        size=15,
        leading=23,
        fill=(0.83, 0.83, 0.81),
    )
    pill("KATALOG", 64, 378, fill=(0.20, 0.19, 0.16), ink=WHITE)
    pill("SHOWROOM", 158, 378, fill=(0.20, 0.19, 0.16), ink=WHITE)
    pill("ADMIN", 276, 378, fill=(0.20, 0.19, 0.16), ink=WHITE)
    rect(584, 65, 312, 398, (0.99, 0.985, 0.97))
    text(608, 87, "GARASI PRIME", size=11, font="F2", fill=GOLD)
    text(608, 111, "Cari kendaraan", size=21, font="F2", fill=INK)
    rect(608, 151, 264, 37, (0.94, 0.94, 0.91))
    text(622, 163, "Nama kendaraan atau merek", size=10, fill=MUTED)
    pill("Semua", 608, 202)
    pill("Mobil", 684, 202, fill=(0.94, 0.94, 0.91), ink=MUTED)
    pill("Motor", 752, 202, fill=(0.94, 0.94, 0.91), ink=MUTED)
    for index, (name, detail) in enumerate(
        [
            ("Pilihan kendaraan", "Lihat detail dan harga"),
            ("Showroom pilihan", "Jelajahi toko penjual"),
        ]
    ):
        y = 249 + index * 88
        rect(608, y, 264, 72, WHITE, stroke=(0.88, 0.88, 0.84))
        rect(620, y + 11, 54, 50, (0.92, 0.89, 0.81))
        circle(647, y + 36, 11, (0.74, 0.62, 0.39))
        text(686, y + 15, name, size=11, font="F2", fill=INK)
        text(686, y + 38, detail, size=9, fill=MUTED)
    text(608, 435, "Ilustrasi konseptual, bukan screenshot aplikasi", size=8, fill=MUTED)
    text(64, 490, "Kendaraan  |  Showroom  |  Permintaan  |  Notifikasi", size=10,
         fill=(0.72, 0.72, 0.69))
    pages.append(commands[:])

    header("5 problem engineering", "01  |  Tantangan dan pendekatan", 2)
    engineering_problems = [
        (
            "01 | Akses data dan RLS",
            "Role aplikasi harus selaras dengan kebijakan database agar data pengguna terlindungi.",
            GOLD,
        ),
        (
            "02 | Pencarian katalog",
            "Permintaan pencarian berulang perlu dinormalisasi, dibatasi, dan dimuat bertahap.",
            GREEN,
        ),
        (
            "03 | Sinkronisasi Realtime",
            "Banyak event dapat memicu query berulang; refresh dijadwalkan dan digabungkan.",
            (0.65, 0.40, 0.57),
        ),
        (
            "04 | Layar dan keyboard",
            "Notch, safe area, ukuran layar, dan keyboard dapat menutupi konten atau tombol.",
            (0.32, 0.52, 0.71),
        ),
        (
            "05 | Izin lokasi dan status permintaan",
            "Lokasi perlu izin dan alamat manual; permintaan harus jelas belum berarti transaksi selesai.",
            (0.78, 0.47, 0.24),
        ),
    ]
    positions = [
        (58, 125),
        (494, 125),
        (58, 239),
        (494, 239),
        (58, 353),
    ]
    for index, ((title, body, accent), (x, y)) in enumerate(
        zip(engineering_problems, positions)
    ):
        width = 844 if index == 4 else 408
        card(x, y, width, 94, title, body, accent=accent, body_size=10)
    rect(58, 468, 844, 25, (0.94, 0.91, 0.84))
    text(72, 475, "Pendekatan: akses terkontrol, beban terkelola, UI adaptif, dan status transparan.",
         size=9, font="F2", fill=INK)
    pages.append(commands[:])

    header("Alur pengguna", "02  |  Perjalanan pembeli", 3)
    steps = [
        ("01", "Jelajahi", "Buka katalog kendaraan"),
        ("02", "Cari", "Filter mobil atau motor"),
        ("03", "Evaluasi", "Lihat detail dan showroom"),
        ("04", "Ajukan", "Isi alamat pengantaran"),
        ("05", "Tunggu", "Permintaan menunggu konfirmasi"),
    ]
    for index, (number, title, detail) in enumerate(steps):
        x = 55 + index * 174
        rect(x, 181, 151, 182, WHITE, stroke=(0.88, 0.88, 0.84))
        circle(x + 28, 211, 15, GOLD if index < 3 else GREEN)
        text(x + 21, 204, number, size=9, font="F2", fill=WHITE)
        text(x + 17, 250, title, size=14, font="F2", fill=INK)
        paragraph(detail, x + 17, 282, 118, size=10, leading=15, fill=MUTED)
        if index < 4:
            line(x + 151, 270, x + 171, 270, color=(0.70, 0.67, 0.59), width=2)
    rect(58, 397, 844, 67, DARK)
    text(80, 411, "Transparansi status", size=12, font="F2", fill=(0.96, 0.80, 0.48))
    paragraph(
        "Pengajuan disimpan sebagai permintaan dan masih memerlukan konfirmasi. "
        "Jangan menyebutnya sebagai pembayaran atau pembelian yang telah selesai.",
        80,
        433,
        790,
        size=10,
        leading=14,
        fill=(0.84, 0.84, 0.81),
    )
    pages.append(commands[:])

    header("Katalog kendaraan yang mudah dijelajahi", "03  |  Fitur pembeli", 4)
    features = [
        ("Pencarian marketplace", "Cari nama dan merek kendaraan dengan masukan yang dinormalisasi."),
        ("Kategori kendaraan", "Filter katalog untuk semua kendaraan, mobil, atau motor."),
        ("Urutkan hasil", "Pilih rekomendasi, harga, atau nama kendaraan."),
        ("Favorit dan perbandingan", "Simpan favorit dan bandingkan pilihan kendaraan."),
        ("Detail kendaraan", "Lihat foto, merek, tipe, deskripsi, dan harga."),
        ("Muat bertahap", "Hasil katalog dimuat dalam halaman agar penelusuran tetap ringan."),
    ]
    for index, (title, body) in enumerate(features):
        column = index % 2
        row = index // 2
        card(
            58 + column * 436,
            124 + row * 116,
            408,
            96,
            title,
            body,
            accent=GOLD if column == 0 else GREEN,
            body_size=10,
        )
    rect(58, 473, 844, 1, (0.88, 0.88, 0.84))
    text(58, 481, "Data katalog diambil dari backend Supabase.", size=9, fill=MUTED)
    pages.append(commands[:])

    header("Showroom punya identitas sendiri", "04  |  Fitur penjual", 5)
    rect(58, 128, 355, 326, WHITE, stroke=(0.88, 0.88, 0.84))
    rect(58, 128, 355, 112, (0.18, 0.18, 0.16))
    circle(113, 224, 37, (0.93, 0.88, 0.76))
    circle(113, 224, 27, (0.69, 0.56, 0.32))
    text(167, 166, "SHOWROOM PENJUAL", size=9, font="F2", fill=(0.96, 0.80, 0.48))
    text(167, 188, "Profil toko", size=21, font="F2", fill=WHITE)
    text(82, 267, "Nama showroom, logo, dan gambar sampul", size=11, font="F2", fill=INK)
    line(82, 294, 388, 294)
    text(82, 315, "Kelola listing kendaraan milik showroom", size=11, font="F2", fill=INK)
    line(82, 342, 388, 342)
    text(82, 363, "Listing menunggu moderasi sebelum tampil", size=11, font="F2", fill=INK)
    paragraph(
        "Ilustrasi profil toko - elemen visual ini bukan screenshot aktual.",
        82, 411, 296, size=9, fill=MUTED,
    )
    text(460, 142, "Perjalanan seorang penjual", size=19, font="F2", fill=INK)
    seller_steps = [
        ("Ajukan", "Kirim permohonan showroom."),
        ("Dikonfirmasi", "Admin meninjau status pengajuan."),
        ("Siapkan toko", "Atur identitas showroom yang tersedia."),
        ("Kelola listing", "Tambah dan pantau kendaraan milik toko."),
    ]
    y = 194
    for index, (title, body) in enumerate(seller_steps):
        circle(472, y + 8, 5, GREEN if index == 3 else GOLD)
        text(491, y, title, size=12, font="F2", fill=INK)
        paragraph(body, 491, y + 20, 350, size=10, leading=14, fill=MUTED)
        y += 60
    rect(460, 430, 420, 34, (0.94, 0.91, 0.84))
    text(473, 440, "Listing publik mengikuti status persetujuan.", size=9, font="F2", fill=INK)
    pages.append(commands[:])

    header("Panel admin dan pemberitahuan", "05  |  Operasional", 6)
    admin_features = [
        (58, 126, "Akun pengguna", "Lihat akun, role akses, status aktif, dan keterkaitan showroom."),
        (494, 126, "Moderasi", "Tinjau showroom dan listing kendaraan sebelum ditampilkan."),
        (58, 246, "Permintaan", "Pantau permintaan pengantaran dan statusnya."),
        (494, 246, "Informasi", "Kelola pengumuman dan pemberitahuan dalam aplikasi."),
        (58, 366, "Sinkronisasi", "Panel admin memuat data backend dan memakai pembaruan Realtime."),
        (494, 366, "Kontrol akses", "Akses administratif dibatasi oleh role dan kebijakan database."),
    ]
    for index, (x, y, title, body) in enumerate(admin_features):
        card(
            x, y, 408, 100, title, body,
            accent=GOLD if index % 2 == 0 else GREEN,
            body_size=10,
        )
    text(58, 484, "Sinkronisasi memerlukan koneksi serta konfigurasi Supabase yang benar.",
         size=9, fill=MUTED)
    pages.append(commands[:])

    header("Teknologi dan aliran data", "06  |  Gambaran teknis", 7)
    boxes = [
        (58, 159, 228, "APLIKASI", "Expo Router\nReact Native\nTypeScript"),
        (366, 159, 228, "LAYANAN", "Supabase Auth\nPostgreSQL\nRow Level Security"),
        (674, 159, 228, "PERANGKAT", "Android dan iOS\nLokasi sesuai izin\nNotifikasi"),
    ]
    for x, y, width, title, body in boxes:
        rect(x, y, width, 212, WHITE, stroke=(0.88, 0.88, 0.84))
        pill(title, x + 19, y + 18, fill=(0.94, 0.91, 0.84), ink=GOLD)
        for index, row in enumerate(body.split("\n")):
            text(x + 20, y + 72 + index * 31, row, size=12, font="F2", fill=INK)
    line(288, 262, 358, 262, color=GOLD, width=2)
    line(596, 262, 666, 262, color=GREEN, width=2)
    rect(58, 402, 844, 58, DARK)
    text(80, 416, "Sumber data", size=11, font="F2", fill=(0.96, 0.80, 0.48))
    text(185, 416, "Katalog, profil, showroom, pengumuman, dan permintaan tersimpan di backend.",
         size=10, font="F2", fill=WHITE)
    text(80, 438, "Privasi", size=10, fill=(0.83, 0.83, 0.81))
    text(185, 438, "Akses lokasi dipicu oleh aksi pengguna dan meminta izin perangkat.",
         size=10, fill=(0.83, 0.83, 0.81))
    pages.append(commands[:])

    commands.clear()
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, DARK)
    rect(0, 0, 13, PAGE_HEIGHT, GOLD)
    text(58, 41, "07  |  DEMO DAN PENUTUP", size=9, font="F2", fill=(0.96, 0.80, 0.48))
    text(58, 73, "Dari pencarian ke showroom.", size=28, font="F2", fill=WHITE)
    paragraph(
        "Garasi Prime menghadirkan satu ruang untuk menjelajahi kendaraan, "
        "menemukan penjual, dan mengirim permintaan dengan status yang jelas.",
        58, 121, 780, size=13, leading=20, fill=(0.83, 0.83, 0.81),
    )
    rect(58, 194, 402, 237, (0.14, 0.15, 0.16))
    text(82, 214, "URUTAN DEMONSTRASI", size=10, font="F2", fill=(0.96, 0.80, 0.48))
    demo = [
        "Cari kendaraan dan gunakan filter.",
        "Buka detail, lalu lihat halaman showroom.",
        "Tunjukkan favorit dan perbandingan.",
        "Kirim permintaan pengantaran sebagai contoh.",
        "Buka panel admin dan status pemberitahuan.",
    ]
    y = 246
    for item in demo:
        circle(88, y + 5, 3, GREEN)
        text(101, y, item, size=10, fill=WHITE)
        y += 32
    rect(490, 194, 412, 237, (0.14, 0.15, 0.16))
    text(514, 214, "PENGEMBANGAN SELANJUTNYA", size=10, font="F2",
         fill=(0.96, 0.80, 0.48))
    text(514, 249, "Fokus peningkatan", size=15, font="F2", fill=WHITE)
    next_steps = [
        "Validasi pengalaman di berbagai perangkat.",
        "Optimalkan pemuatan data dan pantau performa backend.",
        "Sempurnakan alur tindak lanjut showroom.",
    ]
    y = 286
    for item in next_steps:
        paragraph(item, 514, y, 340, size=10, leading=15, fill=(0.83, 0.83, 0.81))
        y += 42
    line(58, 474, 902, 474, color=(0.31, 0.31, 0.29))
    text(58, 491, "GARASI PRIME  |  Marketplace kendaraan", size=10,
         fill=(0.72, 0.72, 0.69))
    text(846, 491, "08 / 08", size=9, font="F2", fill=(0.72, 0.72, 0.69))
    pages.append(commands[:])

    return pages


if __name__ == "__main__":
    template.make_pdf(build_pages())
    print(f"Generated {OUTPUT}")
