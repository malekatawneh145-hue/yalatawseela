# موقع التجربة (Staging)

- الزبون: https://malekatawneh145-hue.github.io/yalatawseela/staging/
- الكابتن: https://malekatawneh145-hue.github.io/captain/staging/
- الإدارة: https://malekatawneh145-hue.github.io/captain/staging/admin.html

بيبين فوق شريط أصفر "نسخة تجربة" ورقم النسخة. التطبيق الحقيقي ما بيتأثر.

**انتبه:** موقع التجربة شغّال على نفس قاعدة البيانات الحقيقية، يعني أي طلب بتعمله منه طلب حقيقي بيوصل للكباتن.

## النشر
`tools/staging/deploy.sh` بياخد آخر نسخة من فرع `claude/fixes-review` وبيحطها بمجلد `staging/` على `main`.
لما توافق على النسخة، بندمج الفرع على `main` وبتصير هي التطبيق الحقيقي.
