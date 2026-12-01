# Saboqchi uchun to‘liq tizim rejasi

Hozirgi versiya 1.1.0. Hakaton 1–3-dekabr kunlari. Rasmiy baholash qoidalari hozircha berilmagan. Namoyish oldindan yozilgan video orqali o‘tadi.

## Avval kelishilgan talablar

| Rejim | Mashg‘ulot oqimi |
| --- | --- |
| Umumiy | Erkin mavzuda savol, matn, ovoz va doska orqali suhbat. Ruxsat berilgan muhitda ovozli suhbat va doska kadri uchun Gemini Live. |
| O‘zlashtirish | Darajaga mos tushuntirish va bitta misol. Foydalanuvchi mashqni boshlaganda o‘xshash yangi vazifa ochiladi. |
| Himoya | Matn yoki matnli PDFdan maqsad, usul va natijani ajratish. AI komissiya savollariga javob berish. |
| Dars o‘tish | Bo‘sh doska yoki tayyor chizma. AI o‘quvchi qo‘l ko‘tarib, so‘z berilishini kutadi. |

Doskani ko‘rish va chizma qo‘shish oqimlari saqlanadi. AI taklif qilgan chizma tasdiqdan keyin doskaga tushadi. Ovozli transkriptni tuzatish va dalillarni qayta ko‘rib chiqish mumkin. Baho matnli xulosa ko‘rinishida bo‘ladi. Aniq zidlik topilsa dalili ko‘rsatiladi, dalil yetishmasa “Tekshirilmagan” holati qo‘llanadi.

## Hozirgi holat

- To‘rtta rejim, raqamli doska, chat, PDFdan matn olish va xulosani yuklash kodda bor.
- Frontend va FastAPI yangi papka arxitekturasiga ko‘chirildi. Rejim, brauzer saqlashi, dalil tekshiruvi va Gemini integratsiyasining joylashuvi [arxitektura hujjatida](ARCHITECTURE.md).
- Doska va suhbat holati uchta rejimda shu brauzerda tiklanadi. Himoya materiali va suhbati joriy sahifa xotirasida turadi.
- Lokal hisob ochish, email va parol bilan kirish, hisobni ko‘rish va sessiyadan chiqish ishlaydi.
- 51-portdagi lokal serverda API holati `configured: false` va `enabled: false`. O‘zbekcha ovoz sifati, modelga ulanish va haqiqiy javoblar shu muhitda hali tasdiqlanmagan.

## 1–3-dekabr uchun

1. **1-dekabr — yakuniy oqim.** Har bir karta o‘z rejimini ochishini tekshirish. Himoyada matnli PDF yuklash, matnni ko‘rib chiqish, savolga javob berish va xulosani yuklash oqimini tayyorlash. Rasmli PDF uchun matnni qo‘lda kiritish yo‘lini sinash.
2. **2-dekabr — xatolar va video.** Telefon va kompyuterda mikrofon ruxsati rad etilishi, internet uzilishi va servis limiti holatlarini sinash. Gemini ishlatishga ruxsat tasdiqlangan muhitda Live, STT va TTSni haqiqiy o‘zbekcha mashg‘ulot bilan tekshirish. Aks holda, oldindan yozilgan namunaviy mashg‘ulotni “Namuna” deb belgilab ko‘rsatish.
3. **3-dekabr — yakuniy tekshiruv.** Build, video va namoyish fayllarini tekshirish. Videoda bitta to‘liq Himoya mashg‘uloti va qolgan uch rejimning qisqa ko‘rinishini berish.

## Hakatondan keyingi ishlab chiqarish versiyasi

| Ustuvorlik | Ish | Tayyorlik mezoni |
| --- | --- | --- |
| P0 | AI provayderi va auditoriya | Hamma yoshga ochiq Saboqchi uchun provayderning yozma shartlari auditoriyaga mos. Live, STT va TTS haqiqiy o‘zbekcha sinovdan o‘tgan. |
| P1 | Hisobni tasdiqlash va tiklash | Foydalanuvchi emailini tasdiqlay oladi va unutgan parolini tiklay oladi. |
| P1 | Sessiyalar va ma’lumotlar | Mehmon rejimi mavjud. Hisob ochgan foydalanuvchi mashg‘ulotni boshqa qurilmada davom ettira oladi. Saqlash ixtiyoriy, himoya faylini o‘chirish mumkin. |
| P1 | Backend va xatolar | Serverda ma’lumotga egalik tekshiruvi, so‘rov va fayl limitlari, uzilganda qayta urinish va tushunarli holat xabarlari bor. |
| P1 | Sifat va maxfiylik | To‘g‘ri yechim, chala tushuntirish, aniq zidlik va noaniq javob alohida sinovdan o‘tadi. Ovoz, doska va fayl qachon yuborilishi tushunarli ko‘rsatiladi. |
| P2 | Joylashtirish va kuzatuv | HTTPS, tekshiruv muhiti, ma’lumotlarni tiklash va xizmat xatolarini kuzatish ishlaydi. Jurnallarda API kalitlari, ovoz va PDF matni saqlanmaydi. |

## AI bo‘yicha loyiha qarori

Avvalgi texnik tanlov Gemini API edi. Google’ning amaldagi qo‘shimcha shartlari voyaga yetmaganlarga mo‘ljallangan yoki ular foydalanishi kutiladigan ilovalarda Gemini Developer API’dan foydalanishni cheklaydi. Hamma uchun ochiq relizda real AI ulanishi auditoriyaga mos xizmat shartlari tasdiqlangandan keyin chiqariladi. [Gemini API shartlari](https://ai.google.dev/gemini-api/terms)
