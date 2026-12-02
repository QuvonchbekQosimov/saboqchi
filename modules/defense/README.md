# Dissertatsiya himoyasi

Node.js bilan ishlaydi. Paket o‘rnatish yoki internetga ulanish talab qilinmaydi.

```powershell
node server.mjs
```

Brauzerda http://127.0.0.1:4181 manzilini oching. Bu tashkilotchi oynasi. **Kengash a’zolari** bo‘limida rais, opponent, kengash a’zosi, ilmiy rahbar, ilmiy kotib va himoyachi qo‘shiladi. Har bir a’zoga uning alohida havolasini yuboring. Bitta kompyuterda ikki rolni sinash uchun tashkilotchi va a’zo sahifalarini alohida varaqlarda ochish mumkin. Internetdan uzilgan mahalliy Wi-Fi tarmog‘ida a’zolar taklif havolasi bilan kirishi mumkin.

Himoya mavzusi va himoyachi ismini kiriting, taqdimotni boshlang, materiallar hamda savollarni boshqaring. Yopiq ovoz berish a’zolarining ovozlari natija tasdiqlanguncha yashiriladi. Himoyachi yopiq muhokamadan avtomatik ajratiladi. Barcha belgilangan a’zolar ovoz bergach, qarorni tasdiqlash va bayonnomani yuklab olish mumkin. Yangi himoya oldingi bayonnomani o‘chirmaydi.

`data/session.json` joriy holatni, `data/assets/` yuklangan fayllarni, `data/minutes-*.json` yakunlangan bayonnomalarni saqlaydi. `DEFENSE_DATA_DIR` orqali saqlash joyini, `DEFENSE_PORT` orqali HTTP portni tanlash mumkin.

Kamera va mikrofon uchun bitta kompyuterda `localhost` yoki `127.0.0.1` dan foydalaning. Boshqa qurilmalarda brauzer ishonadigan HTTPS kerak. `DEFENSE_TLS_KEY` va `DEFENSE_TLS_CERT` orqali mahalliy sertifikatni bering. `DEFENSE_TLS_PORT` ham berilsa HTTP tashkilotchi manzili va HTTPS ishtirokchi manzili bitta holatni ulashadi. Taklif manzili mahalliy tarmoqdan aniqlanadi yoki `DEFENSE_INVITE_ORIGIN` bilan belgilanishi mumkin.

## Rollarni sinash

Kirish sahifasida ustoz va himoyachi rollari tanlanadi. Ustoz tashkilotchi oynasida himoyachini qo‘shadi va uning shaxsiy havolasini yuboradi. **Ikkala rolni sinash** tugmasi alohida vaqtinchalik xona ochadi va ustoz hamda himoyachi havolalarini beradi.

Komissiya kartalaridagi namuna videolarining nomlari `public/defense-samples.js` faylida, fayllar `public/media/council-clips/` ichida. Jonli kamera ulanganda uning tasviri namuna ustidan ko‘rinadi.
