# Dominoes Standalone Module (`domino-export`)

نسخة مستقلة وجاهزة للنقل المباشر لأي مشروع **Next.js (App Router + Tailwind CSS)** — تشمل:
- اللعب ضد البوت (Easy / Medium / Hard) أوفلاين بالكامل.
- اللعب مع 2–4 لاعيبة عبر **كود غرفة من 4 أرقام (`Room Code`) + QR واحد** (شغال فورًا بدون Login ولا Database).
- نظام **`101 pts`** (عشرة دومنة) و **`5 rounds`** (5 جولات) + مود **على المكشوف (`Open`)**.
- اللي يكسب آخر راوند هو اللي يبدأ بأي ورقة.
- تنبيه واضح للدور (الورق كله ينور في دورك / يضلم في دور غيرك + Haptic vibration ونغمة تنبيه).
- دعم اختياري لدعوة الأصدقاء المسجلين (`vs Friend`) مع حل مشكلة الدعوات المتأخرة (`supersededByRoomId`).

---

## الملفات

```
domino-export/
├── components/
│   ├── DominoesModal.jsx         # المودال كامل (UI + Bot + Room Code + SSE)
│   └── LocalQrScanner.jsx        # سكانر QR بالكاميرا (BarcodeDetector + jsQR)
├── lib/
│   ├── dominoBus.js              # محرك اللعبة والغرف (Node built-ins فقط)
│   └── dominoAdapter.js          # Adapter خفيف (rate-limit + auth hooks اختيارية)
└── app/
    └── api/
        └── domino/
            ├── route.js          # REST API (create_code / join_code / play / draw / pass / rematch)
            └── stream/
                └── route.js      # SSE real-time updates
```

---

## خطوات النقل لمشروعك (3 خطوات)

### 1. ثبّت المكتبات المطلوبة
```bash
npm install lucide-react qrcode jsqr
```

### 2. انسخ الفولدرات في مشروعك
انسخ محتويات `components/` و`lib/` و`app/api/domino/` لنفس المسارات في مشروع Next.js بتاعك.

> **ملاحظة مهمة للـ Production:**
> `dominoBus.js` بيخزن الغرف في الذاكرة (`globalThis`) — يعني بيشتغل ممتاز على سيرفر Node واحد (VPS / Railway / Render / Fly.io / `next start`). لو هترفع على Serverless متعدد الـ instances زي Vercel بدون sticky memory، انقل تخزين `rooms` و`codes` إلى Redis (Upstash).

### 3. اعرض المودال في أي صفحة
```jsx
'use client';
import { useEffect, useState } from 'react';
import DominoesModal from '@/components/DominoesModal';

export default function Page() {
  const [open, setOpen] = useState(false);
  const [joinCode, setJoinCode] = useState(null);

  // اختياري: لو حد مسح الـ QR بكاميرا الموبايل العادية (/?dominoCode=4829)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('dominoCode')?.replace(/\D/g, '').slice(0, 4);
    if (code?.length === 4) {
      window.history.replaceState({}, '', window.location.pathname);
      setJoinCode(code);
      setOpen(true);
    }
  }, []);

  return (
    <>
      <button onClick={() => setOpen(true)}>Play Dominoes</button>

      <DominoesModal
        open={open}
        onClose={() => {
          setOpen(false);
          setJoinCode(null);
        }}
        initialJoinCode={joinCode}
      />
    </>
  );
}
```

### (اختياري) ربط نظام المستخدمين والأصدقاء
لو مشروعك فيه Login وأصدقاء وعاوز تشغّل دعوة الأصدقاء كمان، عدّل الدوال الجاهزة في `lib/dominoAdapter.js`:
- `requireMe(req)` → رجّع `{ id, username, name, avatar }`
- `resolveFriendTargets(me, usernames)` → رجّع الأصدقاء الموثقين
- `notifyInvitedFriend(me, targetUser, room, modeTag)` → ابعت Web Push أو Notification
