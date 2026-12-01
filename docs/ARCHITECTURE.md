# Saboqchi arxitekturasi

Saboqchi bitta repozitoriydagi ikkita ilovadan iborat. Next.js sahifalari va brauzer mantiqi `frontend/`da, FastAPI va uning adapterlari `backend/`da joylashgan. npm workspace uchun yagona lockfile loyiha ildizida turadi.

```text
Saboqchi/
├── frontend/
│   ├── src/
│   │   ├── app/                 # Sahifa manzillari, layout va sahifa uslublari
│   │   ├── features/
│   │   │   ├── lesson/          # Ish xonasi, to‘rtta rejim, suhbat, doska va ovoz
│   │   │   │   ├── components/  # Panellar, dialoglar, AI o‘quvchilar va xulosa
│   │   │   │   ├── hooks/       # Sessiya, doska holati va ovoz boshqaruvi
│   │   │   │   ├── model/       # Sessiya turlari, AI rollari va Zod sxemalari
│   │   │   │   ├── modes/       # Rejimlar ro‘yxati va metama’lumotlari
│   │   │   │   └── services/    # API, Live, IndexedDB, material uzatish va eksport
│   │   │   ├── marketing/       # Navigatsiya, formalar va interaktiv namoyishlar
│   │   │   ├── account/         # Ro‘yxatdan o‘tish, kirish va hisob holati
│   │   │   └── practice/        # Mahalliy namuna ssenariysi va javob tekshiruvi
│   │   └── shared/              # HTTP klienti, Excalidraw, media va brend havolasi
│   ├── public/                  # Faol media, galereya, doska shriftlari va PDF workeri
│   └── tests/e2e/               # Playwright brauzer sinovlari
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI ilovasi, routerlar va adapterlarni ulash
│   │   ├── core/                # Server konfiguratsiyasi
│   │   ├── application/         # Kirish, dars oqimi va AI provayder interfeysi
│   │   ├── domain/              # Dalil tekshiruvi, sessiya muddati va saqlash interfeysi
│   │   ├── infrastructure/      # Gemini SDK, prompt yuklash va SQLite
│   │   └── interfaces/http/     # HTTP routerlar, so‘rovlarni o‘qish va xatolar
│   ├── prompts/                 # Tizim ko‘rsatmalari, rejimlar, AI rollari va harakatlar
│   └── tests/integration/       # API va Gemini SDK integratsion sinovlari
├── design/                       # Dizayn arxivlari va original videolar
├── docs/                         # Arxitektura, yo‘l xaritasi va dizayn qaydlari
└── scripts/                      # Lokal serverlar va generatsiya qilinadigan media
```

## Mashg‘ulot va API

`/ish-xonasi` sahifasi tasdiqlangan rejim, mavzu va dars identifikatorini `LessonWorkspace`ga uzatadi. Ish xonasi panellarni yig‘adi, `useLessonSession` esa rejim o‘tishlari, chat, qoralama va mashq jarayonini boshqaradi. Doska va ovoz uchun mos ravishda `useLessonBoard` va `useVoiceAndLive` ishlatiladi. `/namuna` shu doska va hisobot imkoniyatlaridan mahalliy ssenariy bilan foydalanadi.

Dars so‘rovi `lesson-api.ts` orqali Next.js’ga keladi va `/api/*` yo‘naltirishi orqali FastAPI routeriga o‘tadi. Router hajm va formatni tekshiradi, `application/lesson/contracts.py`dagi Pydantic sxemasi esa dars ma’lumotini tekshiradi. Dars servisi `AIProvider` interfeysi orqali javob oladi va domen qoidasi javobdagi kuzatuvlarni foydalanuvchining mashq dalillari bilan solishtiradi. Gemini sozlamalari va javobni generatsiya qilish adapterda, prompt matnlari `backend/prompts/`da turadi.

`/api/access`, `/api/lesson`, `/api/live`, `/api/transcribe`, `/api/speech` va `/api/health` amaldagi HTTP shartnomasiga xizmat qiladi. Live klient qisqa muddatli token bilan brauzerdan Gemini’ga ulanadi. Asosiy API kaliti Python serverining muhitida turadi.

## Saqlash va fayllar

- `saboqchi-workspace` IndexedDB bazasidagi `workspace` store’i Umumiy, O‘zlashtirish va Dars o‘tish holatlarini saqlaydi. Joriy `conversations` yozuvi va avvalgi `chat` yozuvi o‘qiladi. Interfeys xabarning `role` maydonidan muallifni inson yoki AI sifatida ko‘rsatadi.
- Himoya materiallari, suhbati va doskasi ochiq sahifa xotirasida turadi. `sessionStorage` formadan ish xonasiga vaqtinchalik uzatish uchun ishlatiladi.
- SQLite bazasi `.saboqchi/backend.sqlite3` manzilida demo kirish sessiyalari va so‘rov hisoblagichlarini yuritadi. Python ildizdagi `.env.local` hamda `.env` fayllarini o‘qiydi.
- `/api/auth/` foydalanuvchi hisoblari uchun ishlaydi. Shu SQLite bazasida scrypt parol xeshlari va bir haftalik hisob sessiyalari yuritiladi. Brauzer sessiya tokenini HttpOnly cookie orqali oladi.
- `frontend/public/dizayn/` galereya va faol sahifalar resurslarini, `frontend/public/oquvchilar/` o‘quvchi mediasini saqlaydi. npm build doska shriftlari va PDF workerini paketlardan tayyorlaydi. Dizayn arxivlari va original videolar `design/`da joylashgan.

## Mahalliy ishga tushirish va tekshirish

Loyiha ildizidan `npm ci`, `npm run dev -- --port 3050`, `npm run typecheck`, `npm run build` va `npm run test:e2e` buyruqlari ishlatiladi. Python sinovlari `python -m unittest discover -s backend/tests -v` orqali ishga tushadi. Uvicorn uchun kirish nuqtasi `backend.app.main:app`. O‘rnatish va Playwright brauzerini tayyorlash tartibi [README](../README.md) faylida.

Email tasdiqlash, parolni tiklash, qurilmalararo saqlash, real ishtirokchi takliflari va xona sinxronizatsiyasi keyingi relizlar ko‘lamida. [Yo‘l xaritasi](ROADMAP.md)
