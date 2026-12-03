# Saboqchi

**O‘rgatib o‘rganish uchun o‘zbek tilidagi ta’lim platformasi.** Mavzuni manba asosida o‘rganing, uni doskada tushuntiring va berilgan savollar orqali tushunchangizni tekshiring.

[Laboratoriyalar](#laboratoriyalar) · [Ishga tushirish](#lokal-ishga-tushirish) · [Arxitektura](#arxitektura) · [Sinovlar](#sinovlar)

## Laboratoriyalar

| Laboratoriya | Mashg‘ulot oqimi |
| --- | --- |
| **Jonli dars** | Ustoz xona ochadi, talabalarni taklif qiladi va Excalidraw doskasida tushuntiradi. Talaba qo‘l ko‘tarishi, savol berishi va fikr qoldirishi mumkin. Gemini sozlanganida ustoz AI talabaga ismi bilan murojaat qiladi. Dars yakunida ustoz savollar, faollik va fikrlarni hisobotda ko‘radi. |
| **Ilmiy himoya** | Himoyachi ish matni yoki PDF qo‘shadi, virtual kengash savollarini manba parchasi va sahifasi bilan ko‘radi hamda ustoz-hakamlarni shaxsiy havola orqali taklif qiladi. Xona savol-javob, yopiq ovoz berish va bayonnoma chiqarishni boshqaradi. |
| **O‘zlashtirish** | Foydalanuvchi PDF, DOCX, TXT yoki matn yuklaydi, material bo‘yicha savol beradi va mashq tuzadi. Mahalliy qidiruv mos parchalarni ko‘rsatadi. Gemini sozlanganida suhbat kontekstiga tayangan, manba iqtiboslari bilan beriladigan javobni tanlash mumkin. |

## Lokal ishga tushirish

**Talablar.** Node.js 24+, npm va Python 3.11+. Boshqa qurilmadan LAN orqali sinash uchun OpenSSL kerak. Windowsda ishga tushiruvchi standart Git for Windows katalogidan OpenSSL’ni ham qidiradi.

```sh
git clone https://github.com/QuvonchbekQosimov/saboqchi.git
cd saboqchi
```

### Windows

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm ci
npm run dev -- --port 3050
```

### Linux va macOS

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm ci
npm run dev -- --port 3050
```

Ilovani [127.0.0.1:3050](http://127.0.0.1:3050/) manzilida oching. Laboratoriyalarda ishlash uchun hisob yarating yoki mavjud hisobga kiring. Backend ishga tushganini [health endpoint](http://127.0.0.1:3050/api/health) orqali tekshiring.

Namoyish uchun `npm run build`, keyin `npm start -- --port 3050` buyrug‘ini bajaring. Windowsdagi [Saboqchi.cmd](Saboqchi.cmd) kerak bo‘lsa build tayyorlaydi va ilovani [127.0.0.1:3080](http://127.0.0.1:3080/) manzilida ochadi.

### Talabani bir Wi-Fi tarmog‘ida taklif qilish

1. Ustoz kompyuterida Jonli darsga kiring va xonadan yangi taklif havolasini oling. Talaba aynan shu havolani o‘z qurilmasida ochadi. Havolada ustoz kompyuterining mahalliy IP-manzili bo‘ladi.
2. Launcher ishlatgan HTTPS portini tekshiring. Bosh port `3050` bo‘lsa, LAN porti `3052`. [Saboqchi.cmd](Saboqchi.cmd) uchun LAN porti `3082`. Tarmoq manzilini qo‘lda tanlash uchun launcher boshlanishidan oldin `SABOQCHI_LAN_ADDRESS` ga ustoz kompyuterining mahalliy IPv4 manzilini bering.
3. Sahifa ochilmasa, ikkala qurilma bir-biriga ulana oladigan Wi-Fi tarmog‘ida ekanini, LAN porti tinglayotganini va host firewall shu portga ruxsat berishini tekshiring. TLS ogohlantirishi chiqsa, sinov qurilmasi host yaratgan `.saboqchi/.local-tls/classroom-ca.cer` sertifikatiga ishonishi kerak. Hisobga kirgach, talaba taklif qilingan xonaga qaytariladi.

### Gemini va email sozlamalari

Muhit o‘zgaruvchilari [.env.example](.env.example) faylida keltirilgan. Gemini sinovi uchun loyiha ildizidagi `.env.local` faylida `GEMINI_API_KEY` ni belgilang va serverni qayta ishga tushiring. Gemini API kaliti va SMTP parolini faqat server muhitida saqlang. Email tasdiqlash va parolni tiklash uchun `SABOQCHI_SMTP_*` qiymatlari alohida sozlanadi.

Jonli sinfda ovozni matnga aylantirish, AI talaba ovozi va fon tahlili alohida model sozlamalaridan foydalanadi. Gemini ruxsati yoki kvotasi yetishmasa, O‘zlashtirish mahalliy qidiruv natijalarini ko‘rsatadi. AI sinovida Google xizmat shartlariga mos loyiha va hisobdan foydalaning. [Gemini API shartlari](https://ai.google.dev/gemini-api/terms)

## Arxitektura

```mermaid
flowchart LR
    B["Brauzer"] --> G["Node.js gateway"]
    G --> F["Next.js / React"]
    G --> A["FastAPI"]
    G --> C["Jonli sinf"]
    G --> D["Ilmiy himoya"]
    C -->|"Hisob sessiyasi"| A
    D -->|"Hisob sessiyasi"| A
    A --> S["SQLite · hisob va manbalar"]
    C --> R["SQLite · xona va hisobot"]
    D --> H["Disk · xonalar va fayllar"]
    A --> AI["Gemini API"]
    C --> AI
    D --> AI
```

| Qism | Vazifasi |
| --- | --- |
| [Frontend](frontend) | Next.js, React va TypeScript. Sahifalar, hisob, material yuklash va foydalanuvchi interfeysi. PDF.js PDF matnini brauzerda ajratadi. |
| [Backend](backend) | FastAPI. Hisoblar, sessiyalar, dars e’lonlari va manba bo‘yicha chat. DOCX matnini ajratish va Gemini javobini manba parchalari bilan bog‘lash. |
| [Jonli sinf](modules/classroom) | Node.js, Excalidraw va xona holati. **SSE** holat yangilanishlarini, **WebRTC** odamlar orasidagi kamera va mikrofonni, **WebSocket** AI audio va buyruqlarini uzatadi. |
| [Ilmiy himoya](modules/defense) | Node.js. Hakam rollari, takliflar, himoya materiallari, ovoz berish va PDFKit orqali bayonnoma. |
| [Gateway](scripts/hackathon.mjs) | Next.js, FastAPI va laboratoriyalarga yo‘naltirish. Lokal xizmatlar brauzerdan bitta asosiy manzilda ochiladi. |

Hisob ma’lumotlari, sessiyalar, e’lonlar va ulashilgan materiallar odatda `.saboqchi/backend.sqlite3` da turadi. Sinf holati va hisobotlari `.saboqchi/classroom-reports.sqlite` da, himoya xonalari va materiallari `modules/defense/data/` ichida saqlanadi. Parollar `scrypt` bilan xeshlanadi. Hisob sessiyasi `HttpOnly` cookie orqali yuboriladi va server xonadagi amallar uchun ishtirokchi rolini tekshiradi.

## Sinovlar

Buyruqlarni loyiha ildizida bajaring. Python virtual muhiti faollashtirilgan bo‘lsa, `python` o‘sha muhitdagi interpreterga murojaat qiladi.

```sh
npm run typecheck
npm run build
python -m unittest discover -s backend/tests -v
npm run test:defense
node scripts/check-classroom.mjs
node scripts/check-class-ai-state.mjs
npm run test:e2e
```

Playwright Windowsda Edge’dan, boshqa tizimlarda Chromium’dan foydalanadi. Chromium kerak bo‘lsa, `npx playwright install chromium` buyrug‘ini bajaring. Brauzer sinovlari odatda `3090` portida alohida server va vaqtinchalik bazalarni ochadi. [GitHub Actions](https://github.com/QuvonchbekQosimov/saboqchi/actions/workflows/checks.yml) · [AI talabalar sinovlari](docs/AI-TALABALAR-SINOVI.md)

## Namoyish

1. **Jonli dars.** Doskaga `2x + 3 = 11` yozing. Talabadan savol yuborib, ustoz oynasida navbatni ko‘rsating. Gemini ruxsati bo‘lsa, «Sherbek, bu tenglamani qanday yechamiz?» deb so‘rang. Dars oxirida hisobotni oching.
2. **Ilmiy himoya.** Matnli PDF qo‘shing, manba asosida savollar tayyorlang va bitta savol ostidagi sahifa yoki parchani ko‘rsating. Ustoz-hakam taklifini alohida seansda oching.
3. **O‘zlashtirish.** Qisqa hujjat yuklang, savol bering va javobdan keyin «Buni soddaroq tushuntir» deb yozing. Javob bilan qaysi manba parchasi ko‘rsatilganiga qarang.
