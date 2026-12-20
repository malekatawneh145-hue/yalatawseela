// رابط "رجوع" بصفحة الشروط (كان javascript: بالرابط)
document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[data-back]"); if (a && history.length > 1) { e.preventDefault(); history.back(); } });
