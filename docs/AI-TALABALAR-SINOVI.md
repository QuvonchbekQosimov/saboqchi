# Jonli darsdagi AI talabalar sinovi

Ishlayotgan mahalliy manzil [Jonli dars](http://127.0.0.1:3050/laboratoriyalar/sinf/students.html). Avtomatik brauzer sinovlari alohida bazada bajarildi. Ustoz mikrofonni odatiy tugmadan ochadi yoki **AI talabalar** bo‘limidan savol yozadi.

## Ishlayotgan oqim

- `gemini-3.5-transcribe` darsdagi qisqa audio bo‘lagini o‘zbekcha matnga aylantiradi. Sinf serveri tugallangan matndan ism, qo‘l ko‘tarish va navbatni aniqlaydi. So‘ralgan talabaning javobini `gemini-3.8-live` hosil qiladi va u audio bo‘laklarida yangraydi.
- `gemini-3.1-flash-lite` fon tahliliga va matnli zaxiraga ishlatiladi. Tahlil faqat joriy darsning mavjud dalillariga tayansa hisobotga olinadi. Dars hisobotidagi AI javoblari mavzular bo‘yicha serverda hisoblanadi.
- Taklif qilingan odam AI ovozini xona orqali eshitadi. Odamlar o‘rtasidagi kamera va mikrofon aloqasi mavjud WebRTC kanali orqali davom etadi. Xona bo‘yicha bitta ustoz AI audio egasi sifatida ishlaydi. Ikkinchi oyna egani almashtirishni taklif qiladi.

## Tasdiqlangan natijalar

| Sinov | Kuzatilgan natija |
| --- | --- |
| Gemini 3.8 Live | Haqiqiy provider ovoz qaytardi. To‘rt ovoz haqiqiy provider bilan brauzerda alohida sinovdan o‘tdi. |
| Gemini 3.5 Transcribe | Sun’iy tayyorlangan o‘zbekcha audio “Bu tenglamani qanday yechamiz, Sherbek?” deb transkripsiya qilindi. |
| Gemini 3.1 Flash-Lite | Belgilangan dalil identifikatori va o‘zbekcha savol bilan JSON olindi. |
| Murojaat va xona ruxsati | 40 yozma murojaat server tanlov sinovidan o‘tdi. Ikki xona, ikkinchi tab, taklif bekor qilinishi, bekor qilingan javob audiosi va dars yakuni adapterda tekshirildi. |
| Mikrofondan karnay ijrosigacha | Edge brauzerining sun’iy mikrofoniga o‘zbekcha WAV berildi. Gap oxiridagi Sherbek tanlandi va audio ustozga WS va taklif qilingan talabaga WSS orqali yetib bordi. Dars yakuni ikkala rolda tekshirildi. |
| Kechikish namunasi | Sherbekning ikki sinovida audio bo‘lagi serverga yuborilganidan birinchi brauzer ijrosigacha 2,955–3,411 s. Mikrofon tugmasidan birinchi audio paketi kelguncha 6,638–7,107 s, shu vaqt ichida savol audiosi ham ijro etilgan. Yozma salomlashishlarda birinchi audio paketi 1,453–1,666 s oralig‘ida keldi. |
| Malika bilan ovozli salomlashish | Sun’iy mikrofon orqali savol yuborildi. Malika tanlandi va javobni ikkala brauzer oldi. Audio yuborilganidan brauzer ijrosigacha 2,675 s. |
| Internetga qayta ulanish | Edge brauzerida 5 soniya offline holati va qayta ulanishdan keyingi yangi ovozli savol o‘tdi. |
| Tinglash va gapirish videolari | Malika, Nodira, Sherbek va Azizning kartalari jonli audio boshlanganda gapirish klipiga, audio tugagach tinglash klipiga qaytdi. Nodiraning kattalashtirilgan kartasi ham tekshirildi. |
| 3050 dagi ovoz ulanishi | Avval WebSocket 404 qaytardi. Server yangilangach sahifa, to‘rtta juft video, mikrofon moduli va ustoz ruxsati bilan ovoz ulanishi ishladi. |
| Mavjud loyiha sinovlari | 10 brauzer, 8 backend va 3 himoya sinovi o‘tdi. Sinf serverini qayta ishga tushirish va hisobot sinovi, TypeScript tekshiruvi va production build tugadi. |

Yozma murojaat sinovi transkripsiya aniqligini o‘lchamaydi. Ovozli raqamlar bitta qurilmadagi namunalar, P50 va P95 hali hisoblanmagan. Jismoniy noutbuk mikrofoni va karnayi, jismoniy telefon, 20 soniya offline, sun’iy 300 ms RTT va 45–60 daqiqalik dars reliz sinovida tekshirilishi kerak. Ixtiyoriy Gemini TTS tugmasi hozirgi oqimga ulanmagan. Asosiy ovoz ishlamasa matnli javob ko‘rsatilishi mumkin.

## Suhbat va uzilishlarni qayta sinash
- Yozma 40 murojaatga qo‘shimcha ravishda ismni misolda tilga olish, ritorik savol, so‘z berish, qisqa pauza, aks-sado, ikki xona va provayderning audio oldidan yoki audio paytida uzilishi sinovdan o‘tdi.
- Haqiqiy Gemini sinovida Aziz birinchi hisobga 6, “davom et”dan keyingi hisobga 21 deb javob berdi. Umumiy “kim javob beradi?” buyrug‘ida qo‘l ko‘tarildi, ovoz chiqmagan. Ustoz tushuntirishni davom ettirishini aytganda ham ovoz chiqmagan.
- Edge brauzeridagi yozuvli mikrofon sinovida audio yuborilganidan ijrogacha 3,48–4,14 s o‘lchandi. Shundan 1,45–2,97 s transkripsiya, 1,07–1,89 s ovozning birinchi bo‘lagi uchun ketdi. Mikrofon yozuvi tugashini aniqlash uchun ishlatiladigan sukut bu vaqtga kirmaydi. Bir sinovda 5 soniyalik tarmoq uzilishidan keyin mehmon ham yangi javobni oldi. Bu tanlangan sinovlar bo‘yicha o‘lchovlar, uzoq dars statistikasi uchun alohida sinov kerak.

## Auditdagi tuzatishlar

- Ustozning to‘xtash va kutish buyruqlari, savollarni oxiriga qoldirish va navbatni qaytarish regressiya sinovlarida o‘tdi. Uzun ovozdagi davom bo‘laklari bitta navbatga yig‘iladi. Keyingi transkripsiya oldingi gapni saqlashga to‘sqinlik qilmaydi.
- Inson gapirayotgan paytda AI javobi kutadi. Javobni yuborish amalga oshmasa, ko‘tarilgan qo‘l navbatda qoladi. Kech qo‘shilgan brauzer oldingi audio boshini o‘tkazib yuborgan bo‘lsa, keyingi javobni boshidan oladi.
- Har bir AI talaba o‘zining avvalgi javoblariga tayana oladi. Doskadan matn, chizilgan elementlar va siqilgan rasmlar uzatiladi. Gemini siqilgan katta WebP rasmni ko‘rib uning rangini ovozda “Qizil” deb aytdi.
- Fon tahlili eski mavzu dalilini o‘sha mavzuda saqlaydi. Hisobotdagi “Eshitildi” belgisi ustoz brauzeridan kelgan to‘liq ijro tasdig‘iga asoslanadi. Ustozning jismoniy karnaydan eshitganini brauzer o‘lchay olmaydi.
- 10 MB doska bilan sakkizta ketma-ket AI yozuvining SQLite saqlash medianasi 44 ms dan 2 ms ga tushdi. Doska va AI tarixi mustaqil tiklandi.
- Edge sinovida tarmoq besh soniyaga uzildi, keyingi ovozli savol Sherbekka yo‘naltirildi va mobil o‘lchamdagi LAN mehmon ham javobni oldi. Ovoz bo‘lagi uzatilganidan ijro boshlanguncha 4,321 s o‘tdi. Shundan 2,404 s transkripsiya va 1,770 s modelning birinchi audio bo‘lagi uchun ketdi.
- `3050` dagi taklif Wi-Fi uchun alohida HTTPS manzil beradi. Ishonchli CA bilan haqiqiy mahalliy IP orqali dars sahifasi ochildi. Boshqa qurilmada kamera va mikrofon ishlatish uchun mahalliy CA o‘rnatilishi kerak.

## Takrorlash

- `node scripts/check-class-ai-state.mjs`
- `node scripts/check-classroom.mjs`
- Ishlayotgan sinov serverida `node scripts/check-class-ai.cjs` Malikani matnli savoldan sinaydi.
- `node scripts/check-class-ai.cjs d:/sinov/sherbek.wav sherbek` berilgan WAV bilan Edge mikrofon oqimini sinaydi. Savol oldidan qisqa sukut bo‘lishi kerak. Yozuvga sinfdagi shaxsiy dars audiosini kiritish talab qilinmaydi.
