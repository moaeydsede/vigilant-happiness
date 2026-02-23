JoodKids (New v1)

✅ يعمل على GitHub Pages + Firebase (Firestore/Storage/Auth)

الملفات كلها في الجذر بدون مجلدات لسهولة الرفع من الموبايل.

1) ارفع الملفات على Repository جديد
2) فعّل GitHub Pages من Settings -> Pages
3) في Firebase:
   - أنشئ Firestore Database
   - أنشئ collection باسم: products
   - (اختياري) أنشئ Storage
   - فعّل Authentication -> Google (للوحة التحكم)

4) ضع Firestore Rules كما في الملف: firestore.rules

الأدمن UID:
dZS7jUaB43aCL5Km3zr5V4LZuMr1

ملاحظة هامة:
- لا تفتح المشروع من file:// لأن Firebase لن يعمل. استخدم GitHub Pages.
- إذا واجهت مشكلة رفع صور Storage:
  جرّب تعديل storageBucket في firebase-config.js إلى: joodkids-cc621.appspot.com

الواتساب:
- افتح المتجر -> السلة -> ضع رقم واتساب الاستلام بصيغة دولية (مثال: 201155590838)
