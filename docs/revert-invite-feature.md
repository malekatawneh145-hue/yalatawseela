# رجوع عن ميزة شاشة الترحيب وكود الدعوة الجديد (2026-12-21)

لو ما عجبك التعديل، ارجع بالترتيب التالي:

## 1. رجوع تعديل قاعدة البيانات
```
psql ... -f /home/user/yalatawseela/sql/invite_text_2026_12ah_rollback.sql
```
(بيحذف `admin_set_invite_text` والمفتاح `invite_text` من `app_config`)

## 2. رجوع الكود
```
cd /home/user/yalatawseela && git revert <commit-hash-of-feature>
cd /home/user/captain && git revert <commit-hash-of-feature>
```

## 3. نشر
```
# نشر فرع claude/fixes-review على main بعد الرجوع
```

## اللي انضاف (للمرجع)
- شاشة الترحيب للزبائن الجدد (menu.js أو intro.js)
- قسم بلوحة الإدارة لتعديل نص الترحيب (admin.js)
- SQL: `sql/invite_text_2026_12ah.sql` (إضافة مفتاح `invite_text` و RPC)
- واحد يفتح التطبيق أول مرة، بتطلعله شاشة "عندك كود دعوة؟"
- الكود بينادي `redeem_customer_balance_code` (موجود من قبل)
- محفظة الزبون بتستقبل الرصيد

## ما تأثّر
- "ادعُ أصحابك" (menu → mInvite): ما تغيّر، لسا كما هو.
- `use_invite` RPC: ما تغيّر.
- كود دعوة الزبون الشخصي (F190BA): يضل يشتغل كما هو.
