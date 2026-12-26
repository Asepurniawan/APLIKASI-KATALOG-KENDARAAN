# Push token per user

## 1. Jalankan migrasi

Jalankan seluruh file:

`supabase/migrations/20261222001500_create_push_tokens.sql`

Melalui **Supabase Dashboard -> SQL Editor**.

## 2. Deploy Edge Function

Supabase CLI:

```powershell
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase functions deploy send-order-notification --no-verify-jwt
```

Catatan: `--no-verify-jwt` hanya bila Database Webhook dipakai. Untuk
keamanan produksi, konfigurasikan secret webhook dan verifikasi header
signature pada function sebelum mengaktifkan mode tersebut.

Edge Function menggunakan environment bawaan:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Environment tersebut biasanya tersedia pada Edge Function Supabase.

Set secret tambahan:

```powershell
npx supabase secrets set PUSH_WEBHOOK_SECRET=<secret-acak>
```

Pada Database Webhook, tambahkan header:

```text
x-webhook-secret: <secret-acak>
```

Gunakan nilai yang sama pada secret dan header webhook.

## 3. Buat Database Webhook

Di **Supabase Dashboard -> Database -> Webhooks**:

1. Buat webhook untuk tabel `delivery_orders`.
2. Pilih event `Insert` dan `Update`.
3. Target URL:

```text
https://<project-ref>.supabase.co/functions/v1/send-order-notification
```

4. Tambahkan secret yang diperlukan.
5. Simpan webhook.

Edge Function saat ini mengharapkan payload Database Webhook:

```json
{
  "type": "INSERT",
  "table": "delivery_orders",
  "record": {
    "id": "uuid",
    "user_id": "uuid",
    "status": "pending"
  },
  "old_record": null
}
```
