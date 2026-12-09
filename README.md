# Pharma24

**Barnat pa recetë nga farmacia që zgjedh, në derë – Tiranë.**
"Uber Eats" vetëm për farmacitë: farmacitë regjistrohen dhe listojnë produktet me çmim dhe stok, klientët porosisin nga farmacia që duan, korrierët i marrin dhe i dorëzojnë. Pagesa në MVP: **cash në dorëzim**.

| Pjesa | Teknologjia | Kush e përdor |
|---|---|---|
| `apps/mobile` | React Native + Expo (Expo Router) | **Klientët** dhe **korrierët** (një aplikacion, ekrani ndryshon sipas rolit) |
| `apps/web` | Next.js | **Farmacitë** (porositë, produktet, profili) dhe **admini** (aprovimi i farmacive dhe korrierëve) |
| `supabase/` | Supabase (Postgres, Auth, Storage, Realtime, Edge Functions) | Backend-i: databaza, rregullat e sigurisë (RLS), njoftimet push |

## Si funksionon

```
Klienti (mobile)            Farmacia (web)              Korrieri (mobile)
────────────────            ──────────────              ─────────────────
zgjedh farmacinë
shton produkte në shportë
konfirmon (cash)  ───────►  "E re" + sinjal zanor
                            Prano / Refuzo ───────────► shfaqet te "Porosi të lira" (+ push)
                            Në përgatitje               "Merre këtë porosi"
                            Gati për korrierin ───────► push: "Porosia është gati"
ndjek në hartë  ◄───────────────────────────────────── "E mora" + vendndodhja live
                                                        "U dorëzua dhe u pagua"
```

- Totali dhe stoku llogariten **në server** (funksioni `place_order`), jo në telefon. Stoku zbritet në momentin e porosisë dhe kthehet nëse porosia anulohet/refuzohet.
- Çdo rol sheh vetëm të dhënat e veta (Row Level Security në Postgres).
- Farmacitë shfaqen te klientët vetëm pasi i aprovon admini. Korrierët marrin porosi vetëm pasi i aprovon admini.
- **Vetëm produkte pa recetë.** Databaza e ndalon një produkt me `requires_prescription = true`. Tabela `prescriptions` dhe bucket-i privat `prescriptions` janë gati për fazën kur të shtohet ngarkimi i recetës.

## Struktura

```
apps/
  web/                    Paneli i farmacisë (/farmacia) dhe i adminit (/admin)
  mobile/                 Aplikacioni i klientit (src/app/(klient)) dhe korrierit (src/app/(korrier))
supabase/
  migrations/             Skema e databazës, RLS, funksionet, storage
  functions/notify-order/ Edge Function për njoftimet push
  seed.sql                Produkte demo (opsionale)
  tests/                  Test i rrjedhës së plotë (ekzekutohet në CI)
```

---

## Konfigurimi hap pas hapi

Ju duhen këto llogari (të gjitha kanë plan falas për fillim):

| Shërbimi | Për çfarë | Çelësat që duhen |
|---|---|---|
| [Supabase](https://supabase.com) | Databaza, login, foto, realtime | `Project URL`, `anon public key` |
| [Google Cloud](https://console.cloud.google.com) | Hartat në aplikacion | Çelës API për *Maps SDK for Android* dhe *Maps SDK for iOS* |
| [Firebase](https://console.firebase.google.com) | Njoftimet push në Android (FCM) | `google-services.json` + çelësi i llogarisë së shërbimit (për EAS) |
| [Expo / EAS](https://expo.dev) | Ndërtimi i aplikacionit dhe dërgimi i push | `EAS_PROJECT_ID` |

### 1. Supabase

1. Krijoni një projekt të ri në [supabase.com](https://supabase.com) (rajoni më i afërt: **Frankfurt – eu-central-1**).
2. Hapni **SQL Editor**, kopjoni gjithë përmbajtjen e `supabase/migrations/20261209000000_init.sql` dhe shtypni **Run**.
   (Ose me CLI: `npx supabase link --project-ref <ref>` dhe `npx supabase db push`.)
3. Te **Project Settings → API** kopjoni:
   - `Project URL`
   - `anon public` key

   ⚠️ Çelësin `service_role` mos e vendosni kurrë në aplikacion ose në panelin web.
4. Te **Authentication → URL Configuration** vendosni `Site URL` adresën e panelit web (p.sh. `http://localhost:3000` gjatë zhvillimit).
5. Për testim më të shpejtë mund ta çaktivizoni konfirmimin e email-it: **Authentication → Providers → Email → Confirm email**.

### 2. Paneli web (farmacitë + admini)

```bash
cd apps/web
cp .env.example .env.local      # plotësoni NEXT_PUBLIC_SUPABASE_URL dhe NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev                     # http://localhost:3000
```

**Krijimi i adminit:** regjistrohuni një herë te `/regjistrohu` (ose nga aplikacioni mobil si klient), pastaj në SQL Editor:

```sql
update public.profiles set role = 'admin', is_approved = true
where id = (select id from auth.users where email = 'EMAILI-JUAJ@shembull.com');
```

Roli admin nuk mund të zgjidhet kurrë nga formulari i regjistrimit; vendoset vetëm kështu.

**Të dhëna demo:** pasi të keni regjistruar një farmaci, ekzekutoni `supabase/seed.sql` në SQL Editor. E aprovon farmacinë e parë dhe i shton 10 produkte.

Publikimi: paneli mund të vendoset falas në [Vercel](https://vercel.com) (Root Directory: `apps/web`, me të njëjtat env variables).

### 3. Aplikacioni mobil (klientët + korrierët)

```bash
cd apps/mobile
cp .env.example .env            # plotësoni të paktën EXPO_PUBLIC_SUPABASE_URL dhe EXPO_PUBLIC_SUPABASE_ANON_KEY
npm install
npx expo start
```

Skanoni QR kodin me aplikacionin **Expo Go** në telefon. Në Expo Go funksionojnë login-i, porositë, harta dhe vendndodhja. Njoftimet push kërkojnë një *development build* (hapi 5).

### 4. Google Maps

1. Në [Google Cloud Console](https://console.cloud.google.com) krijoni një projekt dhe aktivizoni **Maps SDK for Android** dhe **Maps SDK for iOS**.
2. Te **APIs & Services → Credentials** krijoni një çelës API (kufizojeni te aplikacioni `al.pharma24.app`).
3. Vendoseni te `apps/mobile/.env`: `GOOGLE_MAPS_ANDROID_API_KEY` dhe `GOOGLE_MAPS_IOS_API_KEY`.
4. Opsionale për panelin web: aktivizoni **Maps Embed API** dhe vendosni `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

Navigimi i korrierit hap Google Maps në telefon, kështu që nuk kërkon çelës shtesë.

### 5. Njoftimet push (FCM)

Aplikacioni ruan në profil një *Expo push token*. Edge Function `notify-order` dërgon njoftimet përmes Expo Push, i cili në Android kalon nëpërmjet **FCM**.

1. `cd apps/mobile && npx eas-cli@latest init` → kopjoni ID-në e projektit te `.env` si `EAS_PROJECT_ID`.
2. Në [Firebase Console](https://console.firebase.google.com) shtoni një aplikacion Android me paketën `al.pharma24.app` dhe shkarkoni `google-services.json` në `apps/mobile/` (është në `.gitignore`).
3. Në Firebase: **Project settings → Service accounts → Generate new private key**, pastaj ngarkojeni me `npx eas-cli credentials` (Android → Google Service Account Key for FCM V1).
4. Ndërtoni aplikacionin: `npx eas-cli build --profile development --platform android`.
5. Publikoni funksionin dhe vendosni sekretin:
   ```bash
   npx supabase functions deploy notify-order --no-verify-jwt
   npx supabase secrets set WEBHOOK_SECRET=<një-tekst-i-gjatë-i-rastësishëm>
   ```
6. Në Supabase: **Database → Webhooks → Create a new hook**
   - Tabela: `orders`, ngjarjet: `Insert` dhe `Update`
   - Lloji: *Supabase Edge Functions* → `notify-order`
   - Header: `x-webhook-secret: <i njëjti tekst si më sipër>`

Kush njoftohet: klienti për çdo ndryshim statusi; të gjithë korrierët e aprovuar kur farmacia pranon një porosi të re; korrieri i caktuar kur porosia është gati. Farmacia njoftohet në panel në kohë reale me sinjal zanor.

---

## Kontrollet

```bash
npm run install:all
npm run check        # lint + build i web-it, typecheck i mobile
```

CI (GitHub Actions) ekzekuton të njëjtat kontrolle dhe teston skemën e databazës me `supabase/tests/flow_test.sql` (regjistrim → aprovim → porosi → korrier → dorëzim → anulim, plus rregullat e sigurisë).

## Kufizimet e MVP-së dhe hapat e ardhshëm

- Vetëm cash; pagesa me kartë mund të shtohet më vonë.
- Vendndodhja e korrierit dërgohet kur aplikacioni është i hapur (jo në sfond).
- Tarifa e dërgesës është fikse për çdo farmaci (jo sipas distancës).
- Barnat me recetë: skema është gati (`prescriptions`), duhet rrjedha e ngarkimit dhe e verifikimit, si dhe kontrolli ligjor në Shqipëri.
- Koordinatat e farmacisë futen me dorë (nga Google Maps); mund të shtohet zgjedhja në hartë.
