from pathlib import Path
import textwrap


PAGE_WIDTH = 960
PAGE_HEIGHT = 540
OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "presentasi-hantu-car.pdf"
NAVY = (0.055, 0.090, 0.160)
INK = (0.09, 0.14, 0.23)
MUTED = (0.37, 0.43, 0.52)
BLUE = (0.14, 0.39, 0.91)
TEAL = (0.05, 0.67, 0.62)
PALE = (0.96, 0.97, 0.99)
WHITE = (1.0, 1.0, 1.0)
commands = []


def rgb(color, stroke=False):
    operator = "RG" if stroke else "rg"
    commands.append(
        f"{color[0]:.3f} {color[1]:.3f} {color[2]:.3f} {operator}"
    )


def text(x, top, value, size=12, font="F1", fill=INK):
    rgb(fill)
    baseline = PAGE_HEIGHT - top - size
    safe = value.encode("cp1252", "replace").decode("cp1252")
    safe = safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    commands.append(
        f"BT /{font} {size} Tf 1 0 0 1 {x:.1f} {baseline:.1f} Tm ({safe}) Tj ET"
    )


def rect(x, top, width, height, fill, stroke=None):
    bottom = PAGE_HEIGHT - top - height
    rgb(fill)
    if stroke:
        rgb(stroke, stroke=True)
        commands.append(f"{x} {bottom} {width} {height} re B")
    else:
        commands.append(f"{x} {bottom} {width} {height} re f")


def line(x1, top1, x2, top2, color=(0.84, 0.87, 0.91), width=1):
    rgb(color, stroke=True)
    commands.append(
        f"{width} w {x1} {PAGE_HEIGHT - top1} m "
        f"{x2} {PAGE_HEIGHT - top2} l S"
    )


def circle(cx, top, radius, fill):
    k = radius * 0.55228475
    cy = PAGE_HEIGHT - top
    rgb(fill)
    commands.append(
        f"{cx + radius:.2f} {cy:.2f} m "
        f"{cx + radius:.2f} {cy + k:.2f} {cx + k:.2f} {cy + radius:.2f} {cx:.2f} {cy + radius:.2f} c "
        f"{cx - k:.2f} {cy + radius:.2f} {cx - radius:.2f} {cy + k:.2f} {cx - radius:.2f} {cy:.2f} c "
        f"{cx - radius:.2f} {cy - k:.2f} {cx - k:.2f} {cy - radius:.2f} {cx:.2f} {cy - radius:.2f} c "
        f"{cx + k:.2f} {cy - radius:.2f} {cx + radius:.2f} {cy - k:.2f} {cx + radius:.2f} {cy:.2f} c f"
    )


def wrapped(value, width, size):
    columns = max(10, int(width / (size * 0.52)))
    return textwrap.wrap(value, width=columns, break_long_words=False) or [""]


def paragraph(value, x, top, width, size=12, fill=MUTED, leading=None, font="F1"):
    leading = leading or size * 1.45
    rows = wrapped(value, width, size)
    for index, row in enumerate(rows):
        text(x, top + index * leading, row, size=size, font=font, fill=fill)
    return top + len(rows) * leading


def pill(label, x, top, fill=(0.90, 0.94, 1.0), ink=BLUE):
    rect(x, top, len(label) * 7 + 24, 27, fill)
    text(x + 12, top + 7, label, size=10, font="F2", fill=ink)


def header(title, eyebrow, page):
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, PALE)
    text(54, 29, eyebrow.upper(), size=9, font="F2", fill=BLUE)
    text(54, 53, title, size=27, font="F2", fill=INK)
    line(54, 98, 906, 98)
    line(54, 505, 906, 505)
    text(54, 516, "HANTU CAR  |  PRESENTASI APLIKASI", size=8, fill=MUTED)
    text(879, 516, f"{page:02d} / 08", size=8, font="F2", fill=MUTED)


def card(x, top, width, height, title, body, accent=BLUE, body_size=12):
    rect(x, top, width, height, WHITE, stroke=(0.88, 0.90, 0.94))
    rect(x, top, 5, height, accent)
    text(x + 20, top + 17, title, size=15, font="F2", fill=INK)
    paragraph(body, x + 20, top + 45, width - 40, size=body_size, fill=MUTED)


def build_pages():
    pages = []

    # 1. Cover
    commands.clear()
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, NAVY)
    rect(0, 0, 13, PAGE_HEIGHT, BLUE)
    circle(866, 98, 175, (0.09, 0.16, 0.28))
    circle(866, 98, 124, (0.10, 0.20, 0.34))
    pill("PRESENTASI APLIKASI", 62, 58, fill=(0.13, 0.21, 0.35), ink=(0.62, 0.76, 1.0))
    text(62, 122, "HANTU CAR", size=16, font="F2", fill=(0.55, 0.75, 1.0))
    text(62, 160, "Katalog kendaraan,", size=36, font="F2", fill=WHITE)
    text(62, 204, "lebih mudah dijelajahi.", size=36, font="F2", fill=WHITE)
    paragraph(
        "Aplikasi untuk mencari kendaraan, melihat detail, dan mengirim "
        "permintaan pengantaran dari satu alur.",
        64, 272, 430, size=16, leading=24, fill=(0.78, 0.83, 0.91),
    )
    pill("Expo + React Native", 64, 370, fill=(0.13, 0.21, 0.35), ink=WHITE)
    pill("Supabase", 227, 370, fill=(0.13, 0.21, 0.35), ink=WHITE)

    # Mock catalog panel
    rect(570, 63, 326, 403, (0.98, 0.99, 1.0))
    text(594, 84, "HANTU CAR", size=12, font="F2", fill=BLUE)
    text(594, 108, "Temukan kendaraan", size=21, font="F2", fill=INK)
    rect(594, 149, 278, 38, (0.95, 0.96, 0.98))
    text(609, 161, "Cari merek atau nama kendaraan", size=10, fill=MUTED)
    pill("Semua", 594, 201)
    pill("Mobil", 669, 201, fill=(0.95, 0.96, 0.98), ink=MUTED)
    pill("Motor", 743, 201, fill=(0.95, 0.96, 0.98), ink=MUTED)
    for i, (name, brand, price) in enumerate([
        ("City Hatchback", "Honda", "Mulai dari Rp 300 jt"),
        ("NMAX", "Yamaha", "Mulai dari Rp 32 jt"),
    ]):
        y = 247 + i * 95
        rect(594, y, 278, 79, WHITE, stroke=(0.88, 0.90, 0.94))
        rect(606, y + 12, 55, 55, (0.89, 0.93, 0.98))
        circle(633, y + 39, 12, (0.68, 0.77, 0.91))
        text(674, y + 13, name, size=12, font="F2", fill=INK)
        text(674, y + 32, brand, size=10, fill=MUTED)
        text(674, y + 52, price, size=9, font="F2", fill=BLUE)
    text(594, 444, "Ilustrasi tampilan katalog", size=9, fill=MUTED)
    text(64, 487, "Katalog  |  Detail  |  Pengantaran  |  Pengingat", size=10,
         fill=(0.63, 0.70, 0.81))
    pages.append(commands[:])

    # 2. Need / opportunity
    header("Kebutuhan pengguna", "01  |  Konteks", 2)
    paragraph(
        "Saat mempertimbangkan kendaraan, pengguna perlu menemukan pilihan "
        "yang relevan, membandingkan informasi dasar, dan memahami langkah "
        "berikutnya tanpa berpindah-pindah alur.",
        58, 122, 790, size=15, leading=23, fill=MUTED,
    )
    card(58, 207, 265, 190, "Temukan pilihan",
         "Pencarian nama atau merek dan filter jenis membantu mempersempit katalog.",
         accent=BLUE)
    card(347, 207, 265, 190, "Pahami kendaraan",
         "Detail menampilkan merek, tipe, deskripsi, foto, dan harga yang tersedia.",
         accent=TEAL)
    card(636, 207, 265, 190, "Tentukan langkah",
         "Dari detail, pengguna dapat menyiapkan permintaan pengantaran kendaraan.",
         accent=(0.95, 0.62, 0.14))
    rect(58, 420, 843, 51, (0.90, 0.94, 1.0))
    text(78, 436, "Fokus produk", size=11, font="F2", fill=BLUE)
    text(185, 436, "Alur yang jelas dari eksplorasi katalog sampai permintaan tersimpan.",
         size=12, font="F2", fill=INK)
    pages.append(commands[:])

    # 3. User journey
    header("Satu alur dari katalog ke permintaan", "02  |  Alur pengguna", 3)
    steps = [
        ("01", "Masuk", "Autentikasi akun"),
        ("02", "Jelajahi", "Cari dan filter"),
        ("03", "Pilih", "Baca detail"),
        ("04", "Atur alamat", "GPS atau isi manual"),
        ("05", "Kirim", "Permintaan tersimpan"),
    ]
    x_positions = [57, 231, 405, 579, 753]
    for i, (number, title, detail) in enumerate(steps):
        x = x_positions[i]
        rect(x, 183, 150, 177, WHITE, stroke=(0.88, 0.90, 0.94))
        circle(x + 28, 211, 15, BLUE if i < 3 else TEAL)
        text(x + 21, 204, number, size=9, font="F2", fill=WHITE)
        text(x + 17, 249, title, size=15, font="F2", fill=INK)
        paragraph(detail, x + 17, 280, 116, size=11, leading=16, fill=MUTED)
        if i < 4:
            line(x + 151, 270, x + 171, 270, color=(0.62, 0.69, 0.79), width=2)
    rect(57, 390, 846, 70, NAVY)
    text(80, 407, "Kontrol tetap di tangan pengguna", size=13, font="F2", fill=WHITE)
    paragraph(
        "Lokasi hanya diminta saat dipilih. Alamat dapat diperiksa dan diedit "
        "sebelum pengguna memberi persetujuan untuk mengirim permintaan.",
        80, 430, 790, size=11, leading=15, fill=(0.78, 0.83, 0.91),
    )
    pages.append(commands[:])

    # 4. Features
    header("Fitur utama", "03  |  Apa yang bisa dilakukan", 4)
    cards = [
        (58, 122, "Katalog & pencarian",
         "Cari nama/merek, filter motor atau mobil, dan telusuri hasil bertahap.",
         BLUE),
        (494, 122, "Akun pengguna",
         "Daftar, masuk, dan keluar dengan sesi yang dikelola Supabase Auth.",
         TEAL),
        (58, 246, "Detail & pengingat",
         "Lihat informasi kendaraan; jadwalkan pengingat lokal di Android/iOS.",
         (0.95, 0.62, 0.14)),
        (494, 246, "Permintaan pengantaran",
         "Gunakan lokasi saat ini atau isi alamat manual, lalu kirim permintaan.",
         (0.57, 0.34, 0.82)),
        (58, 370, "Catatan pribadi",
         "Simpan catatan dan muat kembali catatan milik akun yang sedang masuk.",
         (0.12, 0.59, 0.79)),
        (494, 370, "Dashboard",
         "Lihat ringkasan akun dan akses halaman pengguna yang tersedia.",
         (0.91, 0.39, 0.42)),
    ]
    for x, y, title, body, accent in cards:
        card(x, y, 408, 101, title, body, accent=accent, body_size=11)
    pages.append(commands[:])

    # 5. Architecture
    header("Rancangan teknis", "04  |  Arsitektur ringkas", 5)
    rect(58, 151, 236, 212, WHITE, stroke=(0.88, 0.90, 0.94))
    pill("APLIKASI", 78, 171)
    text(78, 214, "Expo Router", size=17, font="F2", fill=INK)
    text(78, 241, "React Native + TypeScript", size=12, fill=MUTED)
    line(78, 274, 270, 274)
    paragraph(
        "Layar dan navigasi untuk katalog, akun, detail, checkout, dan catatan.",
        78, 294, 190, size=11, leading=16, fill=MUTED,
    )

    rect(365, 151, 232, 212, (0.91, 0.96, 1.0), stroke=(0.78, 0.85, 0.96))
    pill("BACKEND", 385, 171, fill=(0.83, 0.90, 1.0))
    text(385, 214, "Supabase", size=19, font="F2", fill=INK)
    text(385, 246, "Auth  +  PostgreSQL", size=12, fill=MUTED)
    line(385, 274, 575, 274, color=(0.78, 0.85, 0.96))
    paragraph(
        "Akun, data kendaraan, catatan, dan permintaan pengantaran.",
        385, 294, 190, size=11, leading=16, fill=MUTED,
    )
    line(295, 249, 359, 249, color=BLUE, width=2)
    line(597, 249, 662, 249, color=TEAL, width=2)

    rect(663, 151, 239, 212, WHITE, stroke=(0.88, 0.90, 0.94))
    pill("FITUR PERANGKAT", 683, 171, fill=(0.87, 0.97, 0.95), ink=(0.04, 0.48, 0.44))
    text(683, 214, "Location", size=14, font="F2", fill=INK)
    text(683, 240, "Notifications", size=14, font="F2", fill=INK)
    text(683, 266, "Haptics", size=14, font="F2", fill=INK)
    paragraph(
        "Izin dan akses perangkat digunakan sesuai aksi pengguna.",
        683, 306, 197, size=11, leading=16, fill=MUTED,
    )

    rect(58, 393, 844, 70, NAVY)
    text(80, 408, "Target", size=11, font="F2", fill=(0.63, 0.76, 1.0))
    text(80, 431, "Android  |  iOS  |  Web", size=14, font="F2", fill=WHITE)
    text(390, 408, "Sesi", size=11, font="F2", fill=(0.63, 0.76, 1.0))
    text(390, 431, "SecureStore native  |  localStorage web", size=13, font="F2", fill=WHITE)
    pages.append(commands[:])

    # 6. Catalog and detail
    header("Jelajahi, bandingkan, lalu pilih", "05  |  Pengalaman katalog", 6)
    # Catalog mockup
    rect(58, 126, 398, 342, WHITE, stroke=(0.88, 0.90, 0.94))
    text(82, 147, "KATALOG", size=10, font="F2", fill=BLUE)
    text(82, 172, "Kendaraan untuk dipilih", size=20, font="F2", fill=INK)
    rect(82, 209, 349, 36, PALE)
    text(96, 220, "Cari nama atau merek kendaraan", size=10, fill=MUTED)
    pill("Semua", 82, 259)
    pill("Mobil", 160, 259, fill=PALE, ink=MUTED)
    pill("Motor", 231, 259, fill=PALE, ink=MUTED)
    for i, (name, brand, price) in enumerate([
        ("Contoh kendaraan A", "Merek kendaraan", "Harga ditampilkan di aplikasi"),
        ("Contoh kendaraan B", "Merek kendaraan", "Harga ditampilkan di aplikasi"),
    ]):
        y = 301 + i * 70
        rect(82, y, 349, 58, WHITE, stroke=(0.91, 0.92, 0.95))
        rect(92, y + 9, 40, 40, (0.89, 0.93, 0.98))
        text(144, y + 9, name, size=11, font="F2", fill=INK)
        text(144, y + 25, brand, size=9, fill=MUTED)
        text(144, y + 40, price, size=8, fill=BLUE)

    # Detail flow panel
    text(510, 142, "Yang membuat katalog praktis", size=18, font="F2", fill=INK)
    bullets = [
        ("Pencarian tertunda", "Mengurangi permintaan berulang saat pengguna mengetik."),
        ("Filter kategori", "Memilih semua kendaraan, mobil, atau motor."),
        ("Muat bertahap", "Hasil dimuat dalam halaman berisi hingga 40 item."),
        ("Detail kendaraan", "Menampilkan informasi dan akses ke langkah pengantaran."),
    ]
    y = 195
    for title, body in bullets:
        circle(520, y + 8, 5, BLUE)
        text(538, y, title, size=13, font="F2", fill=INK)
        paragraph(body, 538, y + 22, 330, size=10, leading=14, fill=MUTED)
        y += 65
    rect(510, 435, 379, 33, (0.90, 0.94, 1.0))
    text(525, 445, "Tampilan pada slide adalah ilustrasi, bukan screenshot langsung.",
         size=9, fill=BLUE)
    pages.append(commands[:])

    # 7. Delivery and privacy
    header("Checkout dengan kontrol dan transparansi", "06  |  Lokasi & privasi", 7)
    steps = [
        ("Pilih lokasi", "Izin lokasi diminta saat tombol ditekan."),
        ("Periksa alamat", "Alamat dapat diedit atau diisi manual."),
        ("Beri persetujuan", "Pengguna menyetujui data yang dikirim."),
        ("Kirim permintaan", "Status tersimpan sebagai pending."),
    ]
    y = 127
    for i, (title, body) in enumerate(steps):
        circle(78, y + 12, 13, BLUE if i < 3 else TEAL)
        text(74, y + 5, str(i + 1), size=10, font="F2", fill=WHITE)
        text(108, y, title, size=14, font="F2", fill=INK)
        paragraph(body, 108, y + 23, 340, size=11, leading=15, fill=MUTED)
        if i < 3:
            line(78, y + 27, 78, y + 71, color=(0.78, 0.83, 0.90), width=2)
        y += 81
    rect(511, 131, 391, 300, WHITE, stroke=(0.88, 0.90, 0.94))
    pill("PERLINDUNGAN DATA", 534, 155, fill=(0.87, 0.97, 0.95), ink=(0.04, 0.48, 0.44))
    text(534, 202, "Yang disimpan", size=17, font="F2", fill=INK)
    paragraph(
        "ID akun, kendaraan, alamat pengantaran, koordinat opsional, status "
        "dan waktu permintaan.",
        534, 233, 340, size=12, leading=18, fill=MUTED,
    )
    line(534, 300, 878, 300)
    text(534, 320, "Yang perlu diketahui", size=14, font="F2", fill=INK)
    paragraph(
        "Permintaan belum merupakan pembayaran atau konfirmasi transaksi. "
        "Tindak lanjut dealer dan pelacakan pesanan belum termasuk dalam alur ini.",
        534, 349, 340, size=11, leading=16, fill=MUTED,
    )
    pages.append(commands[:])

    # 8. Demo and next steps
    commands.clear()
    rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, NAVY)
    text(58, 39, "07  |  PENUTUP", size=9, font="F2", fill=(0.55, 0.75, 1.0))
    text(58, 67, "Siap untuk didemonstrasikan", size=29, font="F2", fill=WHITE)
    paragraph(
        "Tunjukkan alur end-to-end, dari masuk hingga permintaan pengantaran "
        "tersimpan.",
        58, 112, 790, size=14, leading=21, fill=(0.78, 0.83, 0.91),
    )
    rect(58, 180, 408, 256, (0.10, 0.15, 0.24))
    text(82, 202, "URUTAN DEMO", size=11, font="F2", fill=(0.55, 0.75, 1.0))
    demo = [
        "Masuk dengan akun pengguna.",
        "Cari kendaraan dan gunakan filter.",
        "Buka detail dan lihat opsi pengingat.",
        "Pilih kendaraan, isi alamat, lalu kirim permintaan.",
        "Tunjukkan halaman Catatan atau Dashboard.",
    ]
    y = 236
    for item in demo:
        circle(88, y + 5, 3, TEAL)
        text(101, y, item, size=11, fill=WHITE)
        y += 34

    rect(494, 180, 408, 256, (0.10, 0.15, 0.24))
    text(518, 202, "ARAH PENGEMBANGAN", size=11, font="F2", fill=(0.55, 0.75, 1.0))
    text(518, 237, "Usulan tahap berikutnya", size=16, font="F2", fill=WHITE)
    next_steps = [
        "Alur tindak lanjut dan status oleh dealer.",
        "Pelacakan permintaan pengantaran.",
        "Pengujian kegunaan dengan calon pengguna.",
    ]
    y = 276
    for item in next_steps:
        paragraph(item, 518, y, 345, size=11, leading=16, fill=(0.78, 0.83, 0.91))
        y += 46
    line(58, 476, 902, 476, color=(0.27, 0.34, 0.46))
    text(58, 493, "HANTU CAR  |  Katalog kendaraan lintas platform", size=10,
         fill=(0.63, 0.70, 0.81))
    text(864, 493, "08 / 08", size=9, font="F2", fill=(0.63, 0.70, 0.81))
    pages.append(commands[:])
    return pages


def make_pdf(pages):
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids ["
        + b" ".join(f"{5 + index * 2} 0 R".encode("ascii") for index in range(len(pages)))
        + f"] /Count {len(pages)} >>".encode("ascii"),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ]
    for index, page_commands in enumerate(pages):
        page_id = 5 + index * 2
        content_id = page_id + 1
        stream = "\n".join(page_commands).encode("cp1252", "replace")
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> "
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
        f"/Info << /Title (Presentasi Aplikasi Hantu Car) "
        f"/Author (Hantu Car) /Subject (Presentasi aplikasi katalog kendaraan) >> >>\n"
        f"startxref\n{xref_offset}\n%%EOF\n".encode("ascii")
    )
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_bytes(pdf)


if __name__ == "__main__":
    make_pdf(build_pages())
    print(f"Generated {OUTPUT}")
