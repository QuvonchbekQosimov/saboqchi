# Saboqchi

## Birlashtirilgan ilovani ochish

Windowsda loyiha ildizidagi **Saboqchi.cmd** faylini oching. Oldindan tayyorlangan Node paketlari va Python muhiti bilan u frontend, FastAPI, jonli sinf va himoya serverlarini ishga tushiradi. Brauzer manzili **http://127.0.0.1:3080/**. Boshqa kompyuterga ko‘chirganda avval quyidagi bog‘liqliklarni o‘rnatish bo‘limiga amal qiling.

Himoyani boshlagan foydalanuvchi himoyachi sifatida kiradi. Ustoz uchun “Ustoz-hakamni taklif qilish” tugmasidan foydalaning. Manba qo‘shilgach, olti virtual kengash vakili PDF sahifalari yoki matn parchalariga tayangan savollar beradi. Ismni taklif qilingan ustoz o‘zi kiritadi. Himoyachi har bir ustoz uchun rais yoki kengash a’zosi vakolatini tanlab, shaxsiy taklif yaratadi. Rais ovoz berishni vaqtincha to‘xtatib, berilgan ovozlar bilan davom ettirishi mumkin. Qisman qatnashuvda kvorum butun hay’atning yarmidan ko‘pi bo‘lishi kerak. Bunday yakun alohida tasdiqlanadi. Bir xil Wi-Fi tarmog‘ida taklif HTTPS orqali ochiladi. Mahalliy sertifikat uchun ochiq CA fayli ishga tushirilganda `.saboqchi/.local-tls/classroom-ca.cer` manzilida yaratiladi. Jonli Gemini funksiyalari alohida API kalitini talab qiladi.

Himoya xonalari `modules/defense/data/rooms` ichida saqlanadi. Jonli dars xonasi, a’zolari, doskasi va hisobotlari `.saboqchi/classroom-reports.sqlite` bazasida, e’lonlar esa asosiy backend bazasida saqlanadi. Har bir hisob alohida sinf ochadi va “O‘tgan darslar” bo‘limidan hisobotlarini ko‘radi. `node scripts/check-classroom.mjs` sinf serverini qayta ishga tushirib, ikki hisob va ma’lumotlarni tiklashni tekshiradi. `npm run test:defense` himoyachi va hakam huquqlarini tekshiradi. `node scripts/check-defense.cjs` ishlayotgan ilovada ikki rol va taklif havolasini alohida brauzer seanslarida sinaydi.


Next.js, React va Excalidraw asosidagi o‘zbekcha o‘quv muhiti. Umumiy, O‘zlashtirish, Himoya va Dars o‘tish rejimlari bitta doska va chatdan foydalanadi.

Next.js ilovasi `frontend/` npm workspace’ida, FastAPI serveri `backend/` ichida joylashgan. [Arxitektura](docs/ARCHITECTURE.md) · [Yo‘l xaritasi](docs/ROADMAP.md)

## Hackathon laboratoriyalari

`npm run build` va `npm run hackathon` orqali uch laboratoriyani bitta manzilda oching: http://127.0.0.1:3050/#laboratoriyalar. Birinchi o‘rnatishda quyidagi Python va npm bog‘liqliklari kerak. Doska, oddiy mashqlar va mahalliy qidiruv internetga bog‘liq emas. Gemini funksiyalari internetdan foydalanadi.

- Jonli dars: Sardor sinfi materiali, Excalidraw, talabalarni taklif qilish, dars boshqaruvi va savol navbati.
- Ilmiy himoya: komissiya, slayd va hujjatlar, savol-javob, yopiq ovoz va bayonnoma. Ma’lumotlar `modules/defense/data` ichida saqlanadi.
- O‘zlashtirish: alohida sahifada PDF, DOCX, TXT yoki matndan qidirish, manba parchalariga asoslangan chat va mashq. Mahalliy FastAPI kalit talab qilmaydi.

Hackathon serveri loopbackda tinglaydi. Ustoz, talaba va komissiya rollarini bitta kompyuterda turli brauzer oynalari yoki profillarida sinang. Asosiy Saboqchi va Netlify nusxalari alohida ishlaydi.

## Lokal ishga tushirish

Node.js 24 yoki yangiroq va Python 3.11 yoki yangiroq versiya kerak. Repozitoriyni klonlab, buyruqlarni loyiha ildizidan bajaring.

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

Sayt [127.0.0.1:3050](http://127.0.0.1:3050/) da ochiladi. Ishga tushirish skripti Next.js, FastAPI, jonli sinf va himoyani bitta manzilda ochadi. Standart sozlamada FastAPI ichki 8051-portda ishlaydi. [API holati](http://127.0.0.1:3050/api/health) orqali Python’ga ulanishni tekshirish mumkin. Doska va rejimlar AI ulanishidan mustaqil ochiladi.

Gemini ulanishini faqat Google talablariga mos, vakolatli voyaga yetgan operator sozlaydi va ishlatadi. Kirish kodi faqat shu operatorga beriladi. AI ulanishi holati ish xonasida ko‘rsatiladi. Konfiguratsiya namunasida server muhiti va model identifikatorlari ko‘rsatilgan. Asosiy API kaliti serverda qoladi. Brauzerdagi Gemini Live ulanishi bitta sessiyaga cheklangan vaqtinchalik token ishlatadi. Demo serveri standart holda faqat localhost manzilida tinglaydi.

[Namuna mashq](http://127.0.0.1:3050/namuna) AI ulanishisiz ishlaydi. Tayyor izohni o‘qish, doskada mashq qilish, sonli javobni tekshirish va ballarsiz xulosani yuklab olish mumkin. Mashq davomida doska va javob joriy sahifada saqlanadi.

## Foydalanuvchi hisobi

`/royxatdan-otish` sahifasida ism, email va kamida 15 belgili parol bilan lokal hisob ochiladi. `/login` yoki `/kirish` orqali hisobga kiriladi. `/hisob` sahifasida hisob ma’lumotlarini ko‘rish va chiqish mumkin. Parollar scrypt xeshi, sessiyalar esa xeshlangan tokenlar bilan SQLite’da saqlanadi. Himoyalangan amallar uchun hisobga kiriladi. Taklif havolasi orqali kirganda sayt sizni asl xonaga qaytaradi.

## Sinovlar va build

- `npm run typecheck` — TypeScript tekshiruvi.
- `npm run build` — production build.
- `npm start -- --port 3050` — build qilingan sayt va uchala laboratoriyani birga ishga tushirish.
- `python -m unittest discover -s backend/tests -v` — kirish, limitlar, dars va ovoz API’larini sinov javoblari bilan tekshirish.

Python sozlamalarni muhitdan, `.env.local` va `.env` fayllaridan o‘qiydi. SQLite demo sessiyalari va so‘rov hisoblagichlarini `.saboqchi/backend.sqlite3` faylida saqlaydi. Suhbat, audio, doska va PDF matni bu bazaga yozilmaydi. Eski demo sessiyasidan o‘tishda qayta kirish kerak.

## 1.0 versiya

Mashq davomida tushunchalar va ularga bog‘langan dalillar suhbat ustida ochiladi. Yakuniy xulosani UTF-8 matn qilib yuklash mumkin. «Keyingi mashq» Gemini’dan shu tushunchaga mos vazifa oladi va avvalgi mashq dalillarini yangi natijaga qo‘shmaydi. Javobni kutish vaqtida so‘rovni bekor qilish mumkin. AI sessiyasi tugasa, chat qayta ulanish oynasini ochadi. Himoya materialini saqlagach, «Materialni tahlil qilish» orqali birinchi izohni olish mumkin.

## 0.4 versiya

Har bir rejimning doskasi alohida saqlanadi. Umumiy, O‘zlashtirish va Dars o‘tish doskalari brauzer yangilanganda tiklanadi. Himoya doskasi joriy sahifa xotirasida saqlanadi. Umumiy rejimdan mashqqa o‘tilganda O‘zlashtirish doskasi bo‘sh bo‘lsa joriy chizma nusxalanadi. Dars o‘tishda bo‘sh doskadan boshlangan mashq va oldingi dars doskasi orasida qaytish mumkin.

## 0.3 versiya

Har bir rejimning suhbat tarixi, qoralamasi va mashq holati alohida yuritiladi. Himoya mashqidagi material va suhbat sahifa ochiq turganda xotirada saqlanadi. Boshqa rejimlar brauzerda tiklanadi. Umumiy rejimdan mashqqa o‘tilganda, boshlash uchun oxirgi savol va javob O‘zlashtirishga uzatiladi. Xulosadagi «Javobni ko‘rish» javob matni va yuborilgan paytdagi doska rasmini ochadi.

## 0.2 versiya

Mashq xulosasida tegishli javobga qaytish, qiyin tushunchani qayta o‘rganish va keyingi mashqni ochish mumkin. Bilim haqidagi kuzatuvlar faqat mashq uchun yuborilgan javoblarga tayanadi. Transkript tuzatilganda o‘sha qadamning doska holati ishlatiladi, undan keyingi AI javoblari esa oldingi transkriptga tayangani ko‘rsatiladi. Ovozli so‘rov uzilsa, yozuvni qayta yuborish yoki Umumiy rejimda matnga aylantirish mumkin.

## Davom ettirish

- `frontend/src/features/lesson/` — ish xonasi, rejimlar, chat, transkript tahriri va mashq xulosasi.
- `frontend/src/shared/board/Board.tsx` — doska, joriy kadr va tasdiq bilan chizma qo‘shish.
- `backend/app/main.py` serverni yig‘adi. HTTP routerlari `backend/app/interfaces/http/`da, Gemini integratsiyasi `backend/app/infrastructure/ai/`da.
- Gemini so‘rovlari limitga yetsa, ilova tegishli xabarni chiqaradi. Hammasini bitta sessiyada ko‘rsatishga hojat qolmasligi uchun avval Himoya rejimidagi to‘liq mashq videoga olinadi.

### Qolgan tekshiruvlar

1. Vakolatli voyaga yetgan demo operatori bilan haqiqiy Gemini Live, STT va TTS chaqiruvlarini o‘zbekcha ovozda sinash. Model hisobda mavjudligi, kadr uzatish va eshitish sifati shu sinovda tasdiqlanadi.
2. Himoya materiali matn yoki matnli PDF orqali kiritiladi. Matnli PDFning 25 sahifagacha bo‘lgan qismi brauzerda o‘qiladi. Himoya materiali, chizmasi va unga tayangan chat tarixi joriy sahifa xotirasida turadi.
3. Mashq videosini haqiqiy sessiyadan yozib olish.


## Mavzudan birinchi darsgacha

Bosh sahifadagi forma Dars o‘tish rejimini yangi mashg‘ulot bilan ochadi. Mavzu joriy varaqning vaqtinchalik xotirasida uzatiladi. Manzilda tasodifiy dars identifikatori qoladi. Shu manzilni shu brauzerda qayta ochib, mashg‘ulotni davom ettirish mumkin. Boshqa qurilmaga havolani yuborish suhbatni ko‘chirmaydi.

Brauzerda ishlatiladigan resurslar `frontend/public/` ichida. `design/archive/` va `design/video-originals/` papkalari mahalliy dizayn manbalari uchun mo‘ljallangan.

Brauzer sinovlari uchun `npm run build` va `npm run test:e2e` bajaring. Sinovlar uchta laboratoriya bilan `3090` portida alohida server va vaqtinchalik bazalarni ochadi. Portni `SABOQCHI_TEST_PORT` orqali tanlash mumkin. Windowsda Edge ishlatiladi. Boshqa tizimda oldin `npx playwright install chromium` bajaring. Brauzerni `SABOQCHI_BROWSER` orqali tanlash mumkin. Alohida joylashtirilgan Python servisi uchun SABOQCHI_BACKEND_ORIGIN qiymatini Next build vaqtida belgilang.
