// Shared interface labels. Additional languages can supply their own dictionary here.
const messages = {
  "ar": {
    "Open navigation": "فتح قائمة التنقل",
    "Close navigation": "إغلاق قائمة التنقل",
    "Switch to light theme": "التبديل إلى المظهر الفاتح",
    "Switch to dark theme": "التبديل إلى المظهر الداكن",
    "Resume scrolling": "استئناف التمرير",
    "Pause scrolling": "إيقاف التمرير مؤقتًا",
    "Previous featured article": "المقال المميز السابق",
    "Next featured article": "المقال المميز التالي",
    "Read article: ": "قراءة المقال: ",
    "Featured articles are temporarily unavailable.": "المقالات المميزة غير متاحة مؤقتًا.",
    "Browse Tech News": "تصفح أخبار التقنية",
    "Loading…": "جارٍ التحميل…",
    "Loading related articles…": "جارٍ تحميل المقالات ذات الصلة…",
    "Related articles will appear here.": "ستظهر المقالات ذات الصلة هنا.",
    "Today's pioneer is temporarily unavailable.": "رائد اليوم غير متاح مؤقتًا.",
    "TAG SEARCH": "البحث بالوسوم",
    "Tag Search": "البحث بالوسوم",
    "Selected tag": "الوسم المحدد",
    "No articles are currently connected to this tag.": "لا توجد مقالات مرتبطة بهذا الوسم حاليًا."
  },
  "es": {
    "Open navigation": "Abrir navegación",
    "Close navigation": "Cerrar navegación",
    "Switch to light theme": "Cambiar al tema claro",
    "Switch to dark theme": "Cambiar al tema oscuro",
    "Resume scrolling": "Reanudar desplazamiento",
    "Pause scrolling": "Pausar desplazamiento",
    "Previous featured article": "Artículo destacado anterior",
    "Next featured article": "Artículo destacado siguiente",
    "Read article: ": "Leer artículo: ",
    "Featured articles are temporarily unavailable.": "Los artículos destacados no están disponibles temporalmente.",
    "Browse Tech News": "Explorar noticias de tecnología",
    "Loading…": "Cargando…",
    "Loading related articles…": "Cargando artículos relacionados…",
    "Related articles will appear here.": "Aquí aparecerán los artículos relacionados.",
    "Today's pioneer is temporarily unavailable.": "El pionero de hoy no está disponible temporalmente.",
    "TAG SEARCH": "BÚSQUEDA POR ETIQUETAS",
    "Tag Search": "Búsqueda por etiquetas",
    "Selected tag": "Etiqueta seleccionada",
    "No articles are currently connected to this tag.": "No hay artículos vinculados a esta etiqueta actualmente."
  }
};
export function pageLanguage(){return (document.documentElement.lang || 'en').toLowerCase().split('-')[0];}
export function t(message){return messages[pageLanguage()]?.[message] ?? message;}
