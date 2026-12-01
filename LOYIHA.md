# Saboqchi loyiha hujjati

Saboqchi — o‘zbek tilida o‘rgatib o‘rganishga yordam beradigan veb-ilova. Avval foydalanuvchi mavzuni AI ustoz bilan o‘rganadi. Keyin rollar almashadi. Foydalanuvchi mavzuni o‘z so‘zlari bilan tushuntiradi, AI o‘quvchi savol beradi. Javob berish va misol keltirish orqali foydalanuvchi nimani yaxshi tushunganini va qaysi fikrga qaytish kerakligini biladi. Mashg‘ulot chat, ovoz va raqamli doskada davom etadi.

Mavzuni foydalanuvchi tanlaydi. O‘quvchi va mustaqil o‘rganuvchi Saboqchida yangi mavzuni o‘zlashtirishi, talaba yoki tadqiqotchi esa ishini himoya qilishdan oldin savol-javob mashqini o‘tkazishi mumkin. Keyingi versiyada do‘stlar va ustozlar shu mashg‘ulotga AI ishtirokchilari bilan birga qo‘shila oladi.

## Bosh sahifa va mashg‘ulot oqimi

Bosh sahifadagi “O‘quvchi → Ustoz, ikkalasi ham siz” posteri rollar almashinuvini ko‘rsatadi. Pastga tushganda foydalanuvchi loyiha g‘oyasi, dars qanday o‘tishi, interaktiv dars va himoya namoyishlarini ketma-ket ko‘radi. Do‘st qatnashadigan dars va komissiya bilan suhbat oldindan yozilgan ssenariylardan foydalanadi.

Mavzu formasidan Dars o‘tish rejimida yangi mashg‘ulot ochiladi. Rejimlar katalogidan boshqa mashg‘ulotlarni tanlash mumkin. `/namuna` sahifasida tayyor izoh, doskada mashq, javobni tekshirish va xulosani yuklash Gemini ulanishisiz ishlaydi.

Masalan, foydalanuvchi “Fasllar nega almashadi?” mavzusini kiritadi. AI ustoz g‘oyani misol bilan tushuntiradi. Mashq boshlangach, foydalanuvchi doskaga chizib, mavzuni o‘z so‘zlari bilan izohlaydi. AI o‘quvchi qo‘l ko‘taradi va unga navbat berilganda savol beradi. Oxirida foydalanuvchi javoblariga bog‘langan xulosani ko‘radi.

## Mashg‘ulot rejimlari

Hozirgi 1.1.0 versiyasida to‘rtta rejim bitta ish xonasi interfeysidan foydalanadi. Har bir rejim o‘z suhbat va doska holatiga ega.

| Rejim | Mashg‘ulot qanday o‘tadi |
| --- | --- |
| **Umumiy** (`general`) | Foydalanuvchi erkin mavzuda savol beradi, doskada ishlaydi yoki ovoz orqali gaplashadi. Shu suhbatdan O‘zlashtirish mashqiga o‘tishi mumkin. |
| **O‘zlashtirish** (`learn`) | AI mavzuni tanlangan darajaga mos misolda tushuntiradi. Mashq boshlanganda o‘xshash yangi vazifa beradi. Foydalanuvchi yechimini izohlaydi va javobi yuzasidan fikr oladi. |
| **Dars o‘tish** (`teach`) | Dars bosqichida AI ustoz mavzuni tushuntiradi. Mashqda foydalanuvchi ustoz roliga o‘tadi va AI o‘quvchilariga doska, matn yoki ovoz yordamida tushuntiradi. Har bir AI o‘quvchiga foydalanuvchi navbat beradi. |
| **Himoya** (`defend`) | Foydalanuvchi ish matnini kiritadi yoki matnli PDF tanlaydi. AI materialdagi maqsad, usul, natija va dalillarni ajratadi. Mashqda AI komissiyasi savol beradi, foydalanuvchi esa javobini asoslaydi. |

Ovozli javob matnga aylantirilganda foydalanuvchi transkriptni tuzata oladi. AI taklif qilgan chizma tasdiqdan so‘ng doskaga qo‘shiladi. Yozma xulosada tekshirilgan tushunchalar, javobdan dalil va keyingi mashq ko‘rsatiladi. Yetarli dalil bo‘lmasa, tushuncha “Tekshirilmagan” holatida qoladi. Dalilga qaytilganda javob matni va o‘sha paytdagi doska kadri ochiladi. Xulosani matn fayli sifatida yuklash mumkin.

## Amaldagi texnik tuzilma

Frontend — Next.js App Router, React, TypeScript va CSS. Doska Excalidraw asosida ishlaydi. PDF.js matnni brauzerda ajratadi. Backend — Python, FastAPI va Uvicorn. Gemini SDK dars javoblari, ovozni matnga aylantirish (STT), matnni o‘qib berish (TTS) va Gemini Live tokenini yaratish uchun ishlatiladi.

| Papka yoki fayl | Vazifasi |
| --- | --- |
| `frontend/src/app/` | Bosh sahifa, rejimlar katalogi va tanishtiruvlari, ish xonasi, namuna, qo‘llanma va dizayn galereyasi. |
| `frontend/src/features/lesson/` | Ish xonasi, rejimlar, sessiya turlari, chat, doska va ovoz. `hooks/` mashg‘ulot oqimini, `services/` esa API va brauzer xotirasiga ulanishni boshqaradi. |
| `frontend/src/features/marketing/`, `frontend/src/features/practice/` | Navigatsiya, mavzu formalari, bosh sahifa namoyishlari va mahalliy namuna mashqi. |
| `frontend/src/shared/` | Brauzer HTTP klienti, Excalidraw doskasi, mikrofon, PDF o‘qish va brend havolasi. |
| `backend/app/main.py`, `backend/app/interfaces/http/` | FastAPI ilovasi va HTTP routerlari. Dars va kirish mantiqi `application/`da, javob dalillarini tekshirish `domain/`da. |
| `backend/app/infrastructure/ai/`, `backend/prompts/` | Gemini bilan aloqa va rejim, bosqich hamda AI roliga mos ko‘rsatmalar. |
| `backend/app/infrastructure/persistence/`, `backend/app/core/` | SQLite’dagi demo sessiyalari va hisoblagichlari, muhit va model sozlamalari. |
| `frontend/public/`, `design/` | Saytda ishlatiladigan logo, media va shriftlar `frontend/public/` ichida. Dizayn eskizlari arxivlari va original videolar `design/` ichida. |
| `scripts/`, `frontend/tests/e2e/`, `backend/tests/integration/` | Lokal serverlarni ishga tushirish, doska va PDF resurslarini tayyorlash, Playwright va Python sinovlari. |

Lokal muhitga Node.js 24 yoki yangiroq va Python 3.11 yoki yangiroq versiyasi kerak. Bog‘liqliklar o‘rnatilgach, `npm run dev -- --port 3050` Next.js va FastAPI’ni birga ishga tushiradi. Next.js `/api/*` so‘rovlarini 8051-portdagi FastAPI’ga yo‘naltiradi. Server muhiti sozlamalarining namunasi `.env.example` faylida.

Dars so‘rovi rejim, bosqich, xabarlar, doska kadri va kerak bo‘lganda himoya matnini olib boradi. Javobda izoh, maqsadlar, keyingi qadam, chizma taklifi va kuzatuvlar qaytishi mumkin. Shartnoma frontendda Zod, backendda Pydantic orqali tekshiriladi.

| Endpoint | Vazifasi |
| --- | --- |
| `GET /api/health` | Python serveri ishlayotganini bildiradi. |
| `GET /api/access`, `POST /api/access`, `DELETE /api/access` | Demo AI ulanishi holatini ko‘rish, kirish kodi bilan sessiyani ochish va yopish. |
| `POST /api/lesson` | Rejim va mashg‘ulot kontekstidan tuzilmali AI javobini olish. |
| `POST /api/live` | Umumiy rejimda brauzerdan Gemini Live’ga ulanish uchun bir sessiyalik, qisqa muddatli token olish. |
| `POST /api/transcribe`, `POST /api/speech` | Audio yozuvdan matn olish va matnni ovozga aylantirish. |

Mavjud tekshiruvlar `python -m unittest discover -s backend/tests`, `npm run typecheck`, `npm run build` va `npm run test:e2e` orqali ishga tushadi. Brauzer sinovlaridan oldin build va Playwright brauzeri tayyorlanadi. Gemini Live, STT va TTS’ning haqiqiy o‘zbekcha ovoz sifati demo tekshiruv rejasiga kiradi.

## Ma’lumotlar qayerda saqlanadi

- **Vaqtinchalik uzatish.** Mavzu yoki himoya matni formadan ish xonasiga `sessionStorage` orqali uzatiladi. Yangi dars havolasi tasodifiy identifikator oladi. Foydalanuvchi shu havolani o‘sha brauzerda ochib, darsni davom ettira oladi.
- **Brauzerda saqlash.** Umumiy, O‘zlashtirish va Dars o‘tish rejimlarining suhbati va doskasi IndexedDB’da saqlanadi. Har bir rejimning holati alohida tiklanadi.
- **Himoya materiali.** Matnli PDFning dastlabki 25 sahifasigacha brauzerda o‘qiladi. Skan qilingan PDFda o‘qiladigan matn topilmasa, parchani qo‘lda kiritish mumkin. Material, doska va himoya suhbati ochiq sahifa xotirasida turadi.
- **Server ma’lumoti.** `.saboqchi/backend.sqlite3` demo kirish sessiyalari va so‘rov hisoblagichlarini saqlaydi. Asosiy Gemini kaliti server muhitida, demo sessiya identifikatori brauzerda `HttpOnly` cookie orqali yuritiladi.

## Keyingi versiyada birgalikda mashg‘ulot

- **Do‘st bilan dars.** Foydalanuvchi do‘stini o‘quvchi sifatida taklif qiladi. AI o‘quvchilar va taklif qilingan do‘stlar bir xonada bo‘ladi. Do‘st savol berishi va savollarga javob qaytarishi mumkin.
- **Ustoz bilan himoya mashqi.** Foydalanuvchi haqiqiy ustozini mashg‘ulotga taklif qiladi. Masalan, dissertatsiya himoyasidan oldin ustoz AI komissiyasi bilan bir xonada savol berishi va foydalanuvchining javoblariga fikr bildirishi mumkin.
- **Umumiy xona holati.** Har bir xabar yoki savolni kim yuborgani, ishtirokchining inson yoki AI ekani va uning roli ko‘rinadi. Xonaga qo‘shilish, savol berish va materialni ko‘rish huquqlari tekshiriladi. Ishtirokchilar xonadagi chat va doska yangilanishlarini o‘z qurilmalarida ko‘ra olishi kerak.
- **Saqlash va maxfiylik.** Rejada mehmon rejimi, hisob orqali boshqa qurilmada davom ettirish, ixtiyoriy saqlash va saqlangan himoya materialini o‘chirish nazarda tutilgan. Material yoki ovoz qachon AI xizmatiga yuborilishi interfeysda tushunarli bo‘lishi kerak. Ommaviy reliz uchun AI provayderi tanlovi ta’lim auditoriyasiga mos bo‘lishi kerak.

## Arxitektura va yo‘l xaritasi

Amaldagi papka daraxti, modul chegaralari va mashg‘ulot oqimi arxitektura hujjatida. Hisoblar, qurilmalararo saqlash va birgalikda ishlash keyingi relizlar yo‘l xaritasida. [Arxitektura](docs/ARCHITECTURE.md) · [Yo‘l xaritasi](docs/ROADMAP.md)
