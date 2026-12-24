'use strict';

/* ============================================================
   AutoRepair AI — frontend application
   ============================================================ */

const $ = (id) => document.getElementById(id);

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function toast(message, type = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = message;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

async function call(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  let j = null;
  try { j = await r.json(); } catch { j = null; }
  if (!r.ok) throw Error((j && (j.detail || j.error)) || ('HTTP ' + r.status));
  return j;
}

function setLoading(btnId, loading) {
  const b = $(btnId);
  if (!b) return;
  b.disabled = loading;
  b.classList.toggle('loading', loading);
}

/* ---------- icons ---------- */
const svgWrap = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
const ICONS = {
  wrench: svgWrap('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L4 16.7V20h3.3l5.3-5.3a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
  bell: svgWrap('<path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>'),
  gear: svgWrap('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  dashboard: svgWrap('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  devices: svgWrap('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'),
  diagnostics: svgWrap('<path d="M3 12h4l2-6 4 12 2-6h6"/>'),
  shield: svgWrap('<path d="M12 3l7 3v6c0 4.2-2.8 7.3-7 9-4.2-1.7-7-4.8-7-9V6z"/><path d="M9.5 12l1.8 1.8 3.4-3.6"/>'),
  ai: svgWrap('<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>'),
  actions: svgWrap('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L4 16.7V20h3.3l5.3-5.3a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
  transfer: svgWrap('<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/>'),
  services: svgWrap('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M9 11h6M9 15h4"/>'),
  history: svgWrap('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 4v4h4M12 8v4l3 2"/>'),
  phone: svgWrap('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'),
  check: svgWrap('<path d="M20 6L9 17l-5-5"/>'),
  alert: svgWrap('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/>'),
  clock: svgWrap('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  refresh: svgWrap('<path d="M20 11a8 8 0 0 0-14.9-4M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.9 4M20 20v-4h-4"/>'),
  x: svgWrap('<path d="M18 6L6 18M6 6l12 12"/>'),
  play: svgWrap('<path d="M7 5l12 7-12 7z"/>'),
  copy: svgWrap('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  download: svgWrap('<path d="M12 3v12M7 11l5 5 5-5M4 20h16"/>'),
  print: svgWrap('<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="9" rx="2"/><path d="M7 14h10v7H7z"/>'),
  search: svgWrap('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  battery: svgWrap('<rect x="2.5" y="7" width="16" height="10" rx="2.5"/><path d="M21 10.5v3M6 10v4M10 10v4"/>'),
  harddrive: svgWrap('<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M5 13l2-7h10l2 7M7 16.5h.01M10.5 16.5h.01"/>'),
  wifi: svgWrap('<path d="M3 9a15 15 0 0 1 18 0M6 12.5a10 10 0 0 1 12 0M9.5 16a5 5 0 0 1 5 0"/><circle cx="12" cy="19" r="1"/>'),
  apps: svgWrap('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  filetext: svgWrap('<path d="M6 2.5h8l4 4V21.5H6z"/><path d="M14 2.5v4h4M9 12h6M9 16h6"/>'),
  activity: svgWrap('<path d="M3 12h4l2-6 4 12 2-6h6"/>'),
};

function injectIcons(scope = document) {
  scope.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.dataset.iconDone) return;
    const svg = ICONS[el.dataset.icon];
    if (svg) { el.innerHTML = svg; el.dataset.iconDone = '1'; }
  });
}

/* ---------- i18n ---------- */
const I18N = {
  ar: {
    nav_dashboard: 'لوحة التحكم', nav_devices: 'الأجهزة', nav_diagnostics: 'التشخيص الذكي',
    nav_frp: 'فحص FRP', nav_ai: 'تحليل الذكاء الاصطناعي', nav_actions: 'إجراءات الإصلاح',
    nav_transfer: 'نقل الملفات', nav_services: 'خدمات الصيانة', nav_history: 'سجل العمليات',
    tip_adb: 'حالة ADB', tip_lang: 'اللغة', notif_title: 'الإشعارات', notif_all: 'كل السجل', notif_empty: 'لا توجد إشعارات جديدة.',
    settings_title: 'الإعدادات', settings_version: 'إصدار التطبيق', settings_adb: 'ADB',
    settings_ios: 'موصل iPhone', settings_ai: 'الذكاء الاصطناعي', settings_safety: 'الإجراءات المسموحة (سياسة الأمان)',
    settings_lang_note: 'اللغة الإنجليزية تترجم واجهة التطبيق. الرسائل القادمة من الخادم تبقى بالعربية.',
    settings_available: 'جاهز', settings_unavailable: 'غير متوفر', settings_no_actions: 'لا توجد إجراءات مسجلة.',
    status_adb_ok: 'ADB جاهز', status_adb_missing: 'ADB غير متوفر', status_ios_ok: 'موصل iPhone جاهز',
    status_ios_missing: 'موصل iPhone غير مثبت', status_android_connected: 'Android: {n} متصل', status_android_none: 'Android: غير متصل',
    dash_title: 'لوحة التحكم', dash_sub: 'نظرة سريعة على حالة الاتصال والعمليات الأخيرة.',
    btn_discover: 'اكتشاف الأجهزة', btn_refresh: 'تحديث', btn_deselect: 'إلغاء الاختيار', btn_details: 'التفاصيل',
    stat_devices: 'الأجهزة المتصلة', stat_devices_ready: 'جاهز للعمل', stat_devices_other: '{n} غير جاهز',
    stat_total: 'إجمالي العمليات', stat_today: 'اليوم: {n}', stat_success: 'عمليات ناجحة', stat_failed: 'عمليات فاشلة', stat_pending: 'عمليات معلقة',
    dash_device_title: 'الجهاز المحدد', dash_quick_title: 'إجراءات سريعة', quick_diag: 'تشخيص جديد', quick_frp: 'فحص FRP',
    quick_transfer: 'نقل الملفات', quick_services: 'خدمات الصيانة', dash_recent_title: 'آخر العمليات', btn_all_history: 'كل السجل',
    dash_recent_empty: 'لا توجد عمليات مسجلة بعد.', device_none_selected: 'لم يتم تحديد جهاز. اكتشف الأجهزة واختر هاتفاً.',
    dash_device_loading: 'جاري تحميل معلومات الجهاز…', loading: 'جاري التحميل…',
    dev_title: 'إدارة الأجهزة', dev_sub: 'اكتشف الهواتف الموصولة، اختر جهازاً، واعرض بياناته الأساسية.',
    dev_list_title: 'هواتف Android', dev_empty: 'لم يتم العثور على هاتف. وصّل كابلاً جيداً وفعّل USB debugging ثم اضغط «اكتشاف الأجهزة».',
    dev_info_title: 'معلومات الجهاز المحدد', dev_info_empty: 'اختر هاتفاً لعرض معلوماته.',
    dev_ios_title: 'iPhone / iOS', btn_ios: 'فحص موصل iPhone', btn_ios_short: 'إعادة الفحص',
    dev_ios_hint: 'يعتمد اكتشاف iPhone على أداة pymobiledevice3. بعض الفحوصات غير متاحة على Windows وتظهر حالة الموصل فقط.',
    ios_empty: 'اضغط «فحص موصل iPhone» لفحص الأداة والأجهزة الموصولة.', ios_scanning: 'جاري فحص موصل iPhone…',
    ios_next_steps: 'خطوات لازمة:', ios_cli: 'أوامر المكتبة',
    field_manufacturer: 'الشركة المصنعة', field_model: 'الطراز', field_android: 'إصدار Android', field_serial: 'الرقم التسلسلي',
    field_connection: 'نوع الاتصال', field_auth: 'تصريح ADB', field_state: 'الحالة', field_battery: 'البطارية', field_storage: 'التخزين (/data)',
    auth_yes: 'مصرح به', auth_no: 'يحتاج تصريحاً', dev_auth_hint: 'اقبل نافذة «السماح بتصحيح USB» على شاشة الهاتف ثم اضغط تحديث.',
    state_ready: 'جاهز', state_unauthorized: 'يحتاج تصريحاً', state_offline: 'غير متصل',
    storage_used: '{used}% (مستخدم {used_text} من {total}، متاح {free})',
    discover_scanning: 'جاري فحص الأجهزة عبر ADB…', discover_none: 'لم يتم العثور على هاتف جاهز. تحقق من USB debugging والتعريفات ثم أعد الفحص.',
    discover_one: 'تم العثور على هاتف واحد واختياره تلقائياً.', discover_many: 'تم العثور على {n} هواتف؛ اختر جهازاً واحداً من القائمة.',
    diag_title: 'مركز التشخيص الذكي', diag_sub: 'اختر خدمة تشخيص. كل بطاقة تستخدم الفحص الحقيقي المتاح على الجهاز المحدد.',
    btn_full_diag: 'تشخيص Android الشامل', badge_available: 'متاح', badge_unavailable: 'غير متاح', badge_readonly: 'قراءة فقط',
    btn_run: 'تشغيل', btn_unavailable: 'غير متاح', btn_ios_run: 'تشغيل',
    card_full_t: 'تشخيص Android الشامل', card_full_d: 'يجمع البطارية والتخزين والتطبيقات وعينة من سجل النظام في تقرير واحد.',
    card_ios_t: 'تشخيص iPhone', card_ios_d: 'فحص موصل pymobiledevice3 والأجهزة الموصولة وحالة الأداة.',
    card_battery_t: 'صحة البطارية', card_battery_d: 'المستوى، الحرارة، الجهد، الصحة، مصدر الشحن، وتيار البطارية.',
    card_storage_t: 'تحليل التخزين', card_storage_d: 'مساحة /data المستخدمة والمتاحة من التشخيص الشامل.',
    card_perf_t: 'أداء النظام', card_perf_d: 'قياس المعالج والذاكرة غير مدعوم في هذا الإصدار. لا تظهر نتائج تقديرية.',
    card_network_t: 'تشخيص الشبكة', card_network_d: 'Wi-Fi، بيانات الجوال، البلوتوث، الشريحة، المشغّل، ونوع الشبكة.',
    card_apps_t: 'تحليل التطبيقات المثبتة', card_apps_d: 'عدد وأسماء تطبيقات المستخدم من التشخيص الشامل.',
    card_security_t: 'تشخيص الأمان', card_security_d: 'مؤشرات قفل إعادة الضبط (FRP) للقراءة فقط دون أي تغيير.',
    card_logs_t: 'تحليل سجل النظام', card_logs_d: 'عينة من Logcat مع عدد الأخطاء والتحذيرات وأكثر الوسوم.',
    diag_choose_msg: 'اختر هاتفاً من قسم الأجهزة.', diag_multi_msg: 'تم العثور على أكثر من هاتف؛ اختر جهازاً واحداً من قسم الأجهزة.',
    device_selected_msg: 'الجهاز المحدد: {id} — {model}', device_selected_not_ready: 'الجهاز المحدد غير جاهز.',
    progress_diag: 'جاري جمع الأدلة من الهاتف…', report_empty: 'لا يوجد تقرير بعد. اضغط «تشخيص Android الشامل».',
    report_failed: 'تعذر التشخيص: {msg}',
    btn_ai_from_report: 'تحليل بالذكاء الاصطناعي', btn_copy_json: 'نسخ JSON', btn_download: 'تنزيل التقرير',
    prop_platform: 'المنصة', prop_serial: 'المعرّف', prop_version: 'الإصدار', prop_api: 'API', prop_top_tags: 'أكثر وسوم السجل',
    props_log_warns: 'تحذيرات السجل', props_log_lines: 'أسطر السجل',
    prop_manufacturer: 'الشركة المصنعة', prop_model: 'الطراز', prop_android: 'إصدار Android', prop_sdk: 'مستوى API', prop_fingerprint: 'البصمة',
    tab_summary: 'ملخص', tab_device: 'الجهاز', tab_battery: 'البطارية', tab_storage: 'التخزين', tab_packages: 'التطبيقات', tab_logcat: 'السجل', tab_raw: 'JSON خام',
    rs_battery: 'البطارية', rs_battery_health: 'صحة البطارية', rs_storage: 'تخزين /data', rs_packages: 'تطبيقات المستخدم', rs_log_errors: 'أخطاء السجل',
    rs_voltage: 'الجهد {v} mV', rs_storage_sub: 'متاح {free} من {size}', rs_packages_sub: 'مثبتة من المستخدم',
    rs_log_sub: '{lines} سطر • {warns} تحذير', rs_unavailable: 'غير متاحة',
    frp_title: 'مركز فحص FRP', frp_sub: 'فحص مؤشرات قفل إعادة الضبط للقراءة فقط.',
    btn_frp: 'فحص حالة FRP', frp_notice: 'هذا الفحص للقراءة فقط. لا يتجاوز القفل ولا يغيّر أي إعداد على الجهاز، ولا يستطيع تأكيد وجود القفل بشكل قاطع.',
    frp_empty: 'اختر هاتفاً من قسم الأجهزة ثم اضغط «فحص حالة FRP».', frp_scanning: 'جاري قراءة مؤشرات الجهاز…',
    frp_state_setup: 'شاشة الإعداد الأولية', frp_state_ready: 'الإعداد مكتمل', frp_indicators: 'المؤشرات المقروءة', frp_guidance: 'الخطوات المشروعة فقط',
    ai_title: 'تحليل الذكاء الاصطناعي', ai_sub: 'شرح فني للمشكلات المكتشفة وتوصيات مبنية على تقرير التشخيص.',
    btn_analyze: 'تحليل آخر تقرير', ai_msg: 'يعمل التحليل بعد إنشاء تقرير تشخيص. يعمل محلياً بالقواعد إن لم يُضبط مزود ذكاء اصطناعي.',
    ai_ready: 'التقرير جاهز. يمكنك الآن تحليل النتائج.', ai_empty: 'لا يوجد تحليل بعد.', ai_analyzing: 'جاري التحليل…',
    ai_explain_t: 'الشرح الفني', ai_findings_t: 'المشكلات والمؤشرات المكتشفة',
    ai_findings_hint: 'هذه مؤشرات من القواعد المحلية أو النموذج وليست تشخيصاً نهائياً. راجع كل مؤشر قبل تنفيذ أي إصلاح.',
    ai_no_findings: 'لم تظهر مؤشرات في هذا التحليل.', conf_low: 'ثقة منخفضة', conf_medium: 'ثقة متوسطة', conf_high: 'ثقة عالية',
    provider_rules: 'قواعد محلية',
    sev_danger: 'خطر', sev_warn: 'تحذير', sev_info: 'معلومة', sev_ok: 'سليم',
    act_title: 'مركز إجراءات الإصلاح', act_sub: 'الإجراءات المتاحة مصنفة حسب النوع، مع شرح ما يفعله كل إجراء ومخاطره.',
    act_notice: 'لا يوجد مسح بيانات أو تفليش أو تغيير Bootloader في هذا الإصدار. تظهر الإجراءات المسموحة فقط، وتحتاج موافقة صريحة عند الحاجة.',
    cat_power: 'البطارية والطاقة', cat_system: 'نظام Android', cat_network: 'الشبكة', cat_storage: 'التخزين', cat_apps: 'التطبيقات', cat_performance: 'الأداء',
    act_unavailable: 'لا توجد إجراءات متاحة في هذا التصنيف ضمن هذا الإصدار.',
    risk_read_only: 'قراءة فقط', risk_reversible: 'قابل للعكس', risk_destructive: 'مدمّر',
    act_needs_approval: 'يتطلب موافقة صريحة', act_no_approval: 'لا يحتاج موافقة',
    act_android_reboot_name: 'إعادة تشغيل Android', act_android_reboot_desc: 'يعيد تشغيل الهاتف. قد يتوقف العمل الجاري وتفقد التغييرات غير المحفوظة. لا يمسح البيانات.',
    act_android_transfer_name: 'نقل ملفات Android', act_android_transfer_desc: 'نسخ مجلدات آمنة من الهاتف المصدر إلى هاتف آخر أو الكمبيوتر أو USB. يتطلب موافقة صريحة ولا يشمل بيانات التطبيقات المحمية.',
    act_run_reboot: 'إعادة التشغيل (يتطلب تأكيداً)', act_open_transfer: 'فتح مركز نقل الملفات',
    modal_reboot_title: 'تأكيد إعادة التشغيل', modal_reboot_text: 'هل توافق على إعادة تشغيل الهاتف', modal_reboot_warn: 'قد يتوقف العمل الجاري على الجهاز.',
    modal_reboot_confirm: 'نعم، أعد التشغيل', btn_cancel: 'إلغاء',
    tr_title: 'مركز نقل الملفات', tr_sub: 'انسخ مجلدات آمنة من هاتف Android إلى هاتف آخر أو الكمبيوتر أو ذاكرة USB.',
    tr_source: 'الهاتف المصدر (منه)', tr_target_type: 'نوع الوجهة (إليه)', tr_type_phone: 'هاتف Android آخر',
    tr_type_computer: 'مجلد على هذا الكمبيوتر', tr_type_usb: 'ذاكرة USB', tr_dst_phone: 'الهاتف الهدف',
    tr_dst_computer: 'مسار المجلد على الكمبيوتر', tr_dst_usb: 'ذاكرة USB المتصلة', btn_update_paths: 'تحديث المسارات', btn_rescan: 'إعادة الفحص',
    tr_folders_title: 'المجلدات المتاحة على الهاتف المصدر', btn_folders: 'فحص المجلدات',
    tr_option_separate: 'نسخ إلى مجلد منفصل AutoRepairTransfer على الوجهة (لا يغيّر الملفات الموجودة)',
    tr_option_overwrite: 'استبدال الملفات الموجودة على الوجهة',
    tr_notice: 'النقل ينسخ ملفات من الهاتف المصدر إلى الوجهة المختارة ويتطلب موافقتك الصريحة. تأكد أنك تملك الجهاز والوجهة أو لديك إذن مالكهما. لا يشمل النقل إعدادات النظام أو التطبيقات أو كلمات المرور.',
    btn_start_transfer: 'بدء نقل البيانات (يتطلب تأكيداً)', tr_progress_title: 'تقدّم النقل', tr_cancel: 'إلغاء النقل',
    tr_history_title: 'سجل عمليات النقل', tr_history_empty: 'لا توجد عمليات نقل سابقة.',
    tr_modal_title: 'تأكيد نقل البيانات', tr_modal_confirm: 'ابدأ النقل',
    tr_modal_text: 'يبدأ النقل عند الضغط على «ابدأ النقل». يمكنك إلغاؤه أثناء العمل. لا تفصل الكابل عن الهاتف.',
    tr_scanning_folders: 'جاري فحص المجلدات على الهاتف المصدر…', tr_no_folders: 'لم يُعثر على مجلدات قابلة للنقل على الهاتف المصدر.',
    tr_no_folders_allow: 'لا توجد مجلدات في قائمة السماح على هذا الجهاز.',
    tr_direction: 'اتجاه النقل', tr_choose_target: 'اختر الوجهة', tr_choose_source: 'اختر الهاتف المصدر', tr_choose_target_phone: 'اختر الهاتف الهدف', tr_choose_usb: 'اختر ذاكرة USB',
    tr_phone_missing: 'لم يتم العثور على هاتف مصدر جاهز. وصّل هاتف Android وفعّل USB debugging.',
    tr_need_two: 'يتصل هاتف واحد فقط. وصّل هاتفين Android مختلفين، أو اختر الكمبيوتر/USB كوجهة.',
    tr_connect_first: 'وصّل هاتف المصدر وافحص الأجهزة أولاً.',
    tr_ready_phone: 'الهاتفان جاهزان. اختر الهاتف المصدر ثم اضغط «فحص المجلدات».',
    tr_ready_local: 'الهاتف المصدر جاهز. اختر الوجهة ثم اضغط «فحص المجلدات».',
    tr_no_usb: 'لم تُعثر على ذاكرة USB. وصّل الذاكرة ثم اضغط «إعادة الفحص».',
    tr_pick_phone: 'اختر المجلدات المطلوب نقلها إلى الهاتف الهدف.', tr_pick_usb: 'اختر المجلدات المطلوب نسخها إلى ذاكرة USB.', tr_pick_computer: 'اختر المجلدات المطلوب نسخها إلى الكمبيوتر.',
    tr_need_folder: 'اختر مجلداً واحداً على الأقل', tr_need_src: 'اختر هاتف المصدر', tr_same_devices: 'اختر هاتفين مختلفين للمصدر والهدف',
    tr_need_computer_path: 'أدخل مسار مجلد على الكمبيوتر', tr_need_usb: 'اختر ذاكرة USB متصلة',
    tr_from: 'من', tr_to: 'إلى', tr_folders_lbl: 'المجلدات', tr_dest_lbl: 'الوجهة',
    tr_sep_target: 'مجلد AutoRepairTransfer على الوجهة', tr_same_target: 'نفس المسار على الهاتف الهدف',
    tr_files_lbl: 'الملفات الموجودة', tr_files_keep: 'تُترك بدون تغيير', tr_files_overwrite: 'تُستبدل',
    tr_preparing: 'جاري التحضير…', tr_poll_failed: 'تعذر متابعة النقل: {msg}',
    tr_speed: 'السرعة',
    svc_title: 'خدمات الصيانة للعملاء', svc_sub: 'فحوصات سريعة للعتاد تُعرض بلغة واضحة ويمكن طباعة تقريرها للعميل.',
    btn_hw_all: 'فحص العتاد الشامل', btn_print: 'طباعة النتيجة', svc_progress: 'جاري تنفيذ الفحص…',
    svc_other_title: 'خدمات أخرى متاحة', svc_link_diag: 'التشخيص البرمجي', svc_link_frp: 'فحص FRP', svc_link_transfer: 'نقل البيانات', svc_link_actions: 'إجراءات الإصلاح',
    svc_choose_device: 'اختر هاتفاً من قسم الأجهزة لبدء خدمة الفحص.', svc_selected: 'الجهاز المحدد للفحص: {id}',
    ss_ok: 'سليم', ss_warn: 'يحتاج مراجعة', ss_unknown: 'غير معروف', ss_info: 'معلومة',
    hist_title: 'سجل العمليات', hist_sub: 'ابحث وصفّ العمليات، وافتح تفاصيل كل عملية، وصدّر السجل عند الحاجة.',
    btn_export: 'تصدير CSV', hist_search_ph: 'بحث بالجهاز أو التفاصيل...', hist_all_ops: 'كل العمليات', hist_all_status: 'كل الحالات',
    st_success: 'ناجحة', st_failed: 'فاشلة', st_pending: 'معلقة', st_cancelled: 'ملغاة',
    hist_from: 'من', hist_to: 'إلى', btn_search: 'بحث', btn_clear_filters: 'مسح الفلاتر',
    hist_empty: 'لا توجد عمليات مطابقة.', hist_col_time: 'الوقت', hist_col_op: 'العملية', hist_col_device: 'الجهاز', hist_col_status: 'الحالة', hist_col_details: 'التفاصيل',
    hist_showing: 'عرض {from}–{to} من {total}', hist_page: 'صفحة {page} من {pages}', hist_prev: 'السابق', hist_next: 'التالي',
    hist_expand: 'تفاصيل', hist_collapse: 'إخفاء', hist_export_started: 'بدأ تنزيل ملف السجل (CSV).',
    ev_device_discovery: 'اكتشاف الأجهزة', ev_diagnosis: 'التشخيص', ev_ai_analysis: 'التحليل الذكي', ev_action: 'الإجراءات',
    ev_ios_probe: 'فحص iPhone', ev_frp_check: 'فحص FRP', ev_transfer: 'نقل بيانات', ev_service_test: 'فحص خدمة',
    ev_customer_report: 'تقرير العميل', btn_customer_report: 'تقرير العميل (PDF)',
    svc_customer_hint: 'لإنشاء تقرير العميل الموحّد نفّذ التشخيص الشامل وفحص خدمة الصيانة للجهاز نفسه، ثم اضغط «تقرير العميل (PDF)».',
    toast_customer_first_diag: 'أنشئ تقرير التشخيص الشامل أولاً ثم أعد المحاولة.',
    toast_customer_first_service: 'نفّذ فحص خدمة الصيانة أولاً (مثل فحص العتاد الشامل) ثم أعد المحاولة.',
    toast_customer_other_device: 'نتيجة الخدمة أو التشخيص تخص جهازاً آخر؛ أعد تنفيذ الفحص للجهاز المحدد.',
    toast_customer_creating: 'جاري تجهيز تقرير العميل…',
    toast_customer_done: 'تقرير العميل جاهز. استخدم «طباعة / حفظ PDF» في صفحة التقرير.',
    toast_customer_failed: 'فشل إنشاء تقرير العميل: {msg}',
    toast_customer_blocked: 'المتصفح منع فتح نافذة التقرير. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.',
    toast_select_device: 'اختر هاتف Android متصلاً أولاً', toast_need_report: 'أنشئ تقرير تشخيص أولاً',
    toast_error: 'خطأ', toast_copied: 'تم نسخ التقرير', toast_copy_failed: 'تعذر النسخ', toast_downloaded: 'تم تنزيل التقرير',
    toast_scan_failed: 'فشل فحص الأجهزة: {msg}', toast_diag_done: 'اكتمل التشخيص', toast_diag_failed: 'فشل التشخيص: {msg}',
    toast_deselected: 'تم إلغاء اختيار الجهاز', toast_frp_failed: 'فشل فحص FRP: {msg}', toast_frp_done: 'اكتمل فحص FRP (قراءة فقط)',
    toast_ai_failed: 'فشل التحليل: {msg}', toast_reboot_sent: 'أُرسل طلب إعادة التشغيل', toast_reboot_failed: 'فشل الإجراء: {msg}',
    toast_ios_done: 'تم فحص موصل iPhone', toast_ios_missing: 'موصل iPhone غير مثبت',
    toast_paths_failed: 'تعذر فحص الوجهات: {msg}', toast_folders_failed: 'فشل فحص المجلدات: {msg}',
    toast_transfer_started: 'بدأ النقل', toast_transfer_done: 'اكتمل نقل البيانات', toast_transfer_failed: 'فشل النقل',
    toast_transfer_cancelled: 'أُلغي النقل', toast_cancel_failed: 'تعذر الإلغاء: {msg}',
    toast_service_done: 'تم تنفيذ الخدمة', toast_service_failed: 'فشل الفحص: {msg}',
    toast_print_first: 'شغّل فحصاً أولاً ثم اطبع النتيجة', toast_print_old: 'أعد تشغيل الفحص لإنشاء تقرير جديد',
    toast_print_blocked: 'المتصفح منع فتح نافذة التقرير',
    transfer_statuses: 'تم التسليم',
  },
  en: {
    nav_dashboard: 'Dashboard', nav_devices: 'Devices', nav_diagnostics: 'Smart Diagnostics',
    nav_frp: 'FRP Check', nav_ai: 'AI Analysis', nav_actions: 'Repair Actions',
    nav_transfer: 'File Transfer', nav_services: 'Repair Services', nav_history: 'Activity History',
    tip_adb: 'ADB status', tip_lang: 'Language', notif_title: 'Notifications', notif_all: 'All history', notif_empty: 'No new notifications.',
    settings_title: 'Settings', settings_version: 'App version', settings_adb: 'ADB',
    settings_ios: 'iPhone connector', settings_ai: 'AI provider', settings_safety: 'Allowed actions (safety policy)',
    settings_lang_note: 'English translates the app interface. Messages returned by the server stay in Arabic.',
    settings_available: 'Available', settings_unavailable: 'Not available', settings_no_actions: 'No actions registered.',
    status_adb_ok: 'ADB ready', status_adb_missing: 'ADB missing', status_ios_ok: 'iPhone connector ready',
    status_ios_missing: 'iPhone connector missing', status_android_connected: 'Android: {n} connected', status_android_none: 'Android: none',
    dash_title: 'Dashboard', dash_sub: 'Quick overview of connection status and recent operations.',
    btn_discover: 'Discover devices', btn_refresh: 'Refresh', btn_deselect: 'Clear selection', btn_details: 'Details',
    stat_devices: 'Connected devices', stat_devices_ready: 'Ready', stat_devices_other: '{n} not ready',
    stat_total: 'Total operations', stat_today: 'Today: {n}', stat_success: 'Successful', stat_failed: 'Failed', stat_pending: 'Pending',
    dash_device_title: 'Selected device', dash_quick_title: 'Quick actions', quick_diag: 'New diagnosis', quick_frp: 'FRP check',
    quick_transfer: 'File transfer', quick_services: 'Repair services', dash_recent_title: 'Recent operations', btn_all_history: 'All history',
    dash_recent_empty: 'No operations logged yet.', device_none_selected: 'No device selected. Discover devices and choose a phone.',
    dash_device_loading: 'Loading device info…', loading: 'Loading…',
    dev_title: 'Device Management', dev_sub: 'Discover connected phones, select a device, and view its basic info.',
    dev_list_title: 'Android phones', dev_empty: 'No phone found. Connect a good cable, enable USB debugging, then press Discover devices.',
    dev_info_title: 'Selected device info', dev_info_empty: 'Select a phone to view its information.',
    dev_ios_title: 'iPhone / iOS', btn_ios: 'Check iPhone connector', btn_ios_short: 'Re-check',
    dev_ios_hint: 'iPhone discovery depends on pymobiledevice3. Some checks are unavailable on Windows; connector status is shown.',
    ios_empty: 'Press Check iPhone connector to inspect the tool and connected devices.', ios_scanning: 'Checking iPhone connector…',
    ios_next_steps: 'Required steps:', ios_cli: 'Library commands',
    field_manufacturer: 'Manufacturer', field_model: 'Model', field_android: 'Android version', field_serial: 'Serial number',
    field_connection: 'Connection type', field_auth: 'ADB authorization', field_state: 'State', field_battery: 'Battery', field_storage: 'Storage (/data)',
    auth_yes: 'Authorized', auth_no: 'Needs authorization', dev_auth_hint: 'Accept the Allow USB debugging prompt on the phone, then press Refresh.',
    state_ready: 'Ready', state_unauthorized: 'Needs authorization', state_offline: 'Offline',
    storage_used: '{used}% (used {used_text} of {total}, free {free})',
    discover_scanning: 'Scanning devices over ADB…', discover_none: 'No ready phone found. Check USB debugging and drivers, then scan again.',
    discover_one: 'One phone found and selected automatically.', discover_many: '{n} phones found; choose one device from the list.',
    diag_title: 'Smart Diagnostics Center', diag_sub: 'Choose a diagnostic service. Each card uses real available backend checks for the selected device.',
    btn_full_diag: 'Full Android diagnostics', badge_available: 'Available', badge_unavailable: 'Unavailable', badge_readonly: 'Read only',
    btn_run: 'Run', btn_unavailable: 'Unavailable', btn_ios_run: 'Run',
    card_full_t: 'Full Android diagnostics', card_full_d: 'Collects battery, storage, apps, and a system log sample in one report.',
    card_ios_t: 'iPhone diagnostics', card_ios_d: 'Checks the pymobiledevice3 connector, connected devices and tool status.',
    card_battery_t: 'Battery health', card_battery_d: 'Level, temperature, voltage, health, power source, and battery current.',
    card_storage_t: 'Storage analysis', card_storage_d: 'Used and free /data space from the full diagnosis.',
    card_perf_t: 'System performance', card_perf_d: 'CPU and memory measurement is not supported in this release. No estimated results are shown.',
    card_network_t: 'Network diagnostics', card_network_d: 'Wi-Fi, mobile data, Bluetooth, SIM, operator, and network type.',
    card_apps_t: 'Installed apps analysis', card_apps_d: 'Count and names of user-installed apps from the full diagnosis.',
    card_security_t: 'Security diagnostics', card_security_d: 'Read-only reset-protection (FRP) indicators without any change.',
    card_logs_t: 'System log analysis', card_logs_d: 'Logcat sample with error and warning counts and top tags.',
    diag_choose_msg: 'Choose a phone from the Devices section.', diag_multi_msg: 'More than one phone found; choose one device from the Devices section.',
    device_selected_msg: 'Selected device: {id} — {model}', device_selected_not_ready: 'The selected device is not ready.',
    progress_diag: 'Collecting evidence from the phone…', report_empty: 'No report yet. Press Full Android diagnostics.',
    report_failed: 'Diagnosis failed: {msg}',
    btn_ai_from_report: 'Analyze with AI', btn_copy_json: 'Copy JSON', btn_download: 'Download report',
    prop_platform: 'Platform', prop_serial: 'Identifier', prop_version: 'Version', prop_api: 'API', prop_top_tags: 'Top log tags',
    props_log_warns: 'Log warnings', props_log_lines: 'Log lines',
    prop_manufacturer: 'Manufacturer', prop_model: 'Model', prop_android: 'Android version', prop_sdk: 'API level', prop_fingerprint: 'Fingerprint',
    tab_summary: 'Summary', tab_device: 'Device', tab_battery: 'Battery', tab_storage: 'Storage', tab_packages: 'Apps', tab_logcat: 'Logcat', tab_raw: 'Raw JSON',
    rs_battery: 'Battery', rs_battery_health: 'Battery health', rs_storage: '/data storage', rs_packages: 'User apps', rs_log_errors: 'Log errors',
    rs_voltage: 'Voltage {v} mV', rs_storage_sub: 'Free {free} of {size}', rs_packages_sub: 'User-installed',
    rs_log_sub: '{lines} lines • {warns} warnings', rs_unavailable: 'Not available',
    frp_title: 'FRP Diagnostic Center', frp_sub: 'Read-only reset-protection indicators.',
    btn_frp: 'Check FRP status', frp_notice: 'This check is read-only. It does not bypass the lock or change any setting, and it cannot confirm the lock with certainty.',
    frp_empty: 'Choose a phone from Devices, then press Check FRP status.', frp_scanning: 'Reading device indicators…',
    frp_state_setup: 'Setup wizard', frp_state_ready: 'Setup complete', frp_indicators: 'Read indicators', frp_guidance: 'Legitimate steps only',
    ai_title: 'AI Analysis Center', ai_sub: 'Technical explanation of detected problems and recommendations based on the diagnosis report.',
    btn_analyze: 'Analyze latest report', ai_msg: 'Analysis runs after a diagnosis report exists. It uses local rules when no AI provider is configured.',
    ai_ready: 'Report ready. You can analyze the results now.', ai_empty: 'No analysis yet.', ai_analyzing: 'Analyzing…',
    ai_explain_t: 'Technical explanation', ai_findings_t: 'Detected problems and indicators',
    ai_findings_hint: 'These are indicators from local rules or the model, not a final diagnosis. Review each indicator before any repair.',
    ai_no_findings: 'No indicators in this analysis.', conf_low: 'Low confidence', conf_medium: 'Medium confidence', conf_high: 'High confidence',
    provider_rules: 'Local rules',
    sev_danger: 'Critical', sev_warn: 'Warning', sev_info: 'Info', sev_ok: 'OK',
    act_title: 'Repair Actions Center', act_sub: 'Available actions grouped by category, with what each action does and its risks.',
    act_notice: 'No data wipe, flashing, or bootloader change in this release. Only allowlisted actions appear, and approval is required where needed.',
    cat_power: 'Battery and power', cat_system: 'Android system', cat_network: 'Network', cat_storage: 'Storage', cat_apps: 'Applications', cat_performance: 'Performance',
    act_unavailable: 'No actions available in this category in this release.',
    risk_read_only: 'Read only', risk_reversible: 'Reversible', risk_destructive: 'Destructive',
    act_needs_approval: 'Requires explicit approval', act_no_approval: 'No approval needed',
    act_android_reboot_name: 'Reboot Android', act_android_reboot_desc: 'Restarts the phone. Running work may stop and unsaved changes are lost. It does not wipe data.',
    act_android_transfer_name: 'Android file transfer', act_android_transfer_desc: 'Copies safe folders from the source phone to another phone, the computer, or USB. Requires explicit approval; protected app data is not included.',
    act_run_reboot: 'Reboot (requires confirmation)', act_open_transfer: 'Open File Transfer Center',
    modal_reboot_title: 'Confirm reboot', modal_reboot_text: 'Do you agree to reboot the phone', modal_reboot_warn: 'Running work on the device may stop.',
    modal_reboot_confirm: 'Yes, reboot', btn_cancel: 'Cancel',
    tr_title: 'File Transfer Center', tr_sub: 'Copy safe folders from an Android phone to another phone, the computer, or a USB drive.',
    tr_source: 'Source phone (from)', tr_target_type: 'Destination type (to)', tr_type_phone: 'Another Android phone',
    tr_type_computer: 'Folder on this computer', tr_type_usb: 'USB drive', tr_dst_phone: 'Target phone',
    tr_dst_computer: 'Folder path on the computer', tr_dst_usb: 'Connected USB drive', btn_update_paths: 'Refresh paths', btn_rescan: 'Rescan',
    tr_folders_title: 'Folders available on the source phone', btn_folders: 'Scan folders',
    tr_option_separate: 'Copy to a separate AutoRepairTransfer folder on the target (existing files are untouched)',
    tr_option_overwrite: 'Replace existing files on the target',
    tr_notice: 'Transfer copies files from the source phone to the chosen destination and requires your explicit approval. Make sure you own the devices and destination or have the owner permission. System settings, apps, and passwords are not included.',
    btn_start_transfer: 'Start transfer (requires confirmation)', tr_progress_title: 'Transfer progress', tr_cancel: 'Cancel transfer',
    tr_history_title: 'Transfer history', tr_history_empty: 'No previous transfers.',
    tr_modal_title: 'Confirm data transfer', tr_modal_confirm: 'Start transfer',
    tr_modal_text: 'Transfer starts when you press Start transfer. You can cancel it while it runs. Do not unplug the cable from the phone.',
    tr_scanning_folders: 'Scanning folders on the source phone…', tr_no_folders: 'No transferable folders found on the source phone.',
    tr_no_folders_allow: 'No allowlisted folders exist on this device.',
    tr_direction: 'Transfer direction', tr_choose_target: 'Choose destination', tr_choose_source: 'Choose source phone', tr_choose_target_phone: 'Choose target phone', tr_choose_usb: 'Choose USB drive',
    tr_phone_missing: 'No ready source phone found. Connect an Android phone and enable USB debugging.',
    tr_need_two: 'Only one phone is connected. Connect two different Android phones, or choose computer/USB as destination.',
    tr_connect_first: 'Connect the source phone and scan devices first.',
    tr_ready_phone: 'Both phones are ready. Choose the source phone and press Scan folders.',
    tr_ready_local: 'Source phone ready. Choose the destination and press Scan folders.',
    tr_no_usb: 'No USB drive found. Connect the drive and press Rescan.',
    tr_pick_phone: 'Choose the folders to transfer to the target phone.', tr_pick_usb: 'Choose the folders to copy to the USB drive.', tr_pick_computer: 'Choose the folders to copy to the computer.',
    tr_need_folder: 'Choose at least one folder', tr_need_src: 'Choose the source phone', tr_same_devices: 'Choose two different phones for source and target',
    tr_need_computer_path: 'Enter a folder path on the computer', tr_need_usb: 'Choose a connected USB drive',
    tr_from: 'From', tr_to: 'To', tr_folders_lbl: 'Folders', tr_dest_lbl: 'Destination',
    tr_sep_target: 'AutoRepairTransfer folder on the target', tr_same_target: 'Same path on the target phone',
    tr_files_lbl: 'Existing files', tr_files_keep: 'Left unchanged', tr_files_overwrite: 'Replaced',
    tr_preparing: 'Preparing…', tr_poll_failed: 'Could not follow the transfer: {msg}',
    tr_speed: 'Speed',
    svc_title: 'Customer Repair Services', svc_sub: 'Quick hardware checks in plain language, with a printable report for the customer.',
    btn_hw_all: 'Full hardware check', btn_print: 'Print result', svc_progress: 'Running check…',
    svc_other_title: 'Other available services', svc_link_diag: 'Software diagnostics', svc_link_frp: 'FRP check', svc_link_transfer: 'Data transfer', svc_link_actions: 'Repair actions',
    svc_choose_device: 'Choose a phone from the Devices section to start a check.', svc_selected: 'Device under test: {id}',
    ss_ok: 'OK', ss_warn: 'Needs review', ss_unknown: 'Unknown', ss_info: 'Info',
    hist_title: 'Activity History', hist_sub: 'Search and filter operations, expand details, and export the log when needed.',
    btn_export: 'Export CSV', hist_search_ph: 'Search device or details...', hist_all_ops: 'All operations', hist_all_status: 'All statuses',
    st_success: 'Successful', st_failed: 'Failed', st_pending: 'Pending', st_cancelled: 'Cancelled',
    hist_from: 'From', hist_to: 'To', btn_search: 'Search', btn_clear_filters: 'Clear filters',
    hist_empty: 'No matching operations.', hist_col_time: 'Time', hist_col_op: 'Operation', hist_col_device: 'Device', hist_col_status: 'Status', hist_col_details: 'Details',
    hist_showing: 'Showing {from}–{to} of {total}', hist_page: 'Page {page} of {pages}', hist_prev: 'Previous', hist_next: 'Next',
    hist_expand: 'Details', hist_collapse: 'Hide', hist_export_started: 'History CSV download started.',
    ev_device_discovery: 'Device discovery', ev_diagnosis: 'Diagnosis', ev_ai_analysis: 'AI analysis', ev_action: 'Actions',
    ev_ios_probe: 'iPhone probe', ev_frp_check: 'FRP check', ev_transfer: 'Data transfer', ev_service_test: 'Service check',
    ev_customer_report: 'Customer report', btn_customer_report: 'Customer report (PDF)',
    svc_customer_hint: 'To create the unified customer report, run the full diagnosis and a repair service check for the same device, then click “Customer report (PDF)”.',
    toast_customer_first_diag: 'Run the full diagnosis first, then try again.',
    toast_customer_first_service: 'Run a repair service check first (for example the full hardware check), then try again.',
    toast_customer_other_device: 'The service or diagnosis result belongs to another device; rerun the check for the selected device.',
    toast_customer_creating: 'Preparing the customer report…',
    toast_customer_done: 'Customer report is ready. Use “Print / Save PDF” on the report page.',
    toast_customer_failed: 'Could not create the customer report: {msg}',
    toast_customer_blocked: 'The browser blocked the report window. Allow pop-ups and try again.',
    toast_select_device: 'Select a connected Android phone first', toast_need_report: 'Create a diagnosis report first',
    toast_error: 'Error', toast_copied: 'Report copied', toast_copy_failed: 'Copy failed', toast_downloaded: 'Report downloaded',
    toast_scan_failed: 'Device scan failed: {msg}', toast_diag_done: 'Diagnosis complete', toast_diag_failed: 'Diagnosis failed: {msg}',
    toast_deselected: 'Device selection cleared', toast_frp_failed: 'FRP check failed: {msg}', toast_frp_done: 'FRP check complete (read only)',
    toast_ai_failed: 'Analysis failed: {msg}', toast_reboot_sent: 'Reboot request sent', toast_reboot_failed: 'Action failed: {msg}',
    toast_ios_done: 'iPhone connector checked', toast_ios_missing: 'iPhone connector not installed',
    toast_paths_failed: 'Could not scan destinations: {msg}', toast_folders_failed: 'Folder scan failed: {msg}',
    toast_transfer_started: 'Transfer started', toast_transfer_done: 'Data transfer complete', toast_transfer_failed: 'Transfer failed',
    toast_transfer_cancelled: 'Transfer cancelled', toast_cancel_failed: 'Cancel failed: {msg}',
    toast_service_done: 'Service completed', toast_service_failed: 'Check failed: {msg}',
    toast_print_first: 'Run a check first, then print the result', toast_print_old: 'Run the check again to create a new report',
    toast_print_blocked: 'The browser blocked the report window',
  },
};

let currentLang = 'ar';
let statusCache = null;

function t(key, vars) {
  const dict = I18N[currentLang] || I18N.ar;
  let s = dict[key] ?? I18N.ar[key] ?? key;
  if (vars) Object.keys(vars).forEach((k) => { s = s.split('{' + k + '}').join(vars[k]); });
  return s;
}

function i18nOr(key, fallback) {
  const dict = I18N[currentLang] || I18N.ar;
  return dict[key] ?? I18N.ar[key] ?? fallback;
}

function applyLang(lang) {
  currentLang = lang === 'en' ? 'en' : 'ar';
  try { localStorage.setItem('autorepair_lang', currentLang); } catch { /* ignore */ }
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  renderNav();
  renderDevices();
  updateSelectedMessage();
  renderDeviceDetail();
  renderDashboardRecent();
  renderNotifications();
  renderActionCards();
  loadServiceCatalog();
  updateServiceMessage();
  updateTransferDirection();
  if (lastReport) renderReport();
  if (lastAnalysis) renderAnalysis(lastAnalysis);
  if (frpResult) renderFrp(frpResult);
  if (lastServiceResult) renderServiceResult(lastServiceResult);
  if (currentView === 'history' && historyCache.items) renderHistoryTable(historyCache);
  if (statsCache) renderStats(statsCache);
  if (!$('settings-modal').hidden) renderSettings(statusCache);
}

/* ---------- navigation ---------- */
const NAV_ITEMS = [
  { id: 'dashboard', key: 'nav_dashboard', icon: 'dashboard' },
  { id: 'devices', key: 'nav_devices', icon: 'devices' },
  { id: 'diagnostics', key: 'nav_diagnostics', icon: 'diagnostics' },
  { id: 'frp', key: 'nav_frp', icon: 'shield' },
  { id: 'ai', key: 'nav_ai', icon: 'ai' },
  { id: 'actions', key: 'nav_actions', icon: 'actions' },
  { id: 'transfer', key: 'nav_transfer', icon: 'transfer' },
  { id: 'services', key: 'nav_services', icon: 'services' },
  { id: 'history', key: 'nav_history', icon: 'history' },
];
let currentView = 'dashboard';

function renderNav() {
  const nav = $('sidebar');
  if (!nav) return;
  nav.innerHTML = NAV_ITEMS.map((n) =>
    '<button class="nav-item' + (n.id === currentView ? ' active' : '') + '" data-view="' + n.id + '">' +
    '<span class="ico">' + ICONS[n.icon] + '</span><span class="nav-label">' + esc(t(n.key)) + '</span></button>').join('');
  nav.querySelectorAll('.nav-item').forEach((b) =>
    b.addEventListener('click', () => showView(b.dataset.view)));
}

function showView(name) {
  const valid = NAV_ITEMS.some((n) => n.id === name) ? name : 'dashboard';
  currentView = valid;
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.dataset.view === valid));
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === valid));
  try { history.replaceState(null, '', '#' + valid); } catch { /* ignore */ }
  closeNotifications();
  window.scrollTo(0, 0);
  if (valid === 'history') loadHistory(true);
  if (valid === 'transfer') { if (!transferTargets) loadTransferTargets(); loadTransferHistory(); }
  if (valid === 'services') updateServiceMessage();
  if (valid === 'dashboard') { renderDashDevice(); if (!statsCache) loadStats(); }
}

/* ---------- status / notifications / settings ---------- */
function updateAndroidPill() {
  const ready = devicesAll.filter((d) => d.state === 'device').length;
  const pill = $('pill-android');
  if (!pill) return;
  pill.className = 'pill ' + (ready ? 'ok' : (devicesAll.length ? 'warn' : ''));
  pill.querySelector('.pill-text').textContent = ready ? t('status_android_connected', { n: ready }) : t('status_android_none');
}

async function loadStatus() {
  try {
    const s = await call('/api/status');
    statusCache = s;
    $('app-version').textContent = 'v' + (s.version || '1.1.0');
    const adb = $('pill-adb'), ios = $('pill-ios');
    adb.className = 'pill ' + (s.adb.available ? 'ok' : 'bad');
    adb.querySelector('.pill-text').textContent = s.adb.available ? t('status_adb_ok') : t('status_adb_missing');
    adb.title = s.adb.path || '';
    ios.className = 'pill ' + (s.ios.available ? 'ok' : 'warn');
    ios.querySelector('.pill-text').textContent = s.ios.available ? t('status_ios_ok') : t('status_ios_missing');
    updateAndroidPill();
    if (!$('settings-modal').hidden) renderSettings(s);
  } catch { /* status is optional */ }
}

let notifCache = [];
async function loadNotifications() {
  try {
    const [failed, pending] = await Promise.all([
      call('/api/history/query?status=failed&limit=4'),
      call('/api/history/query?status=pending&limit=4'),
    ]);
    const items = [...(failed.items || []), ...(pending.items || [])]
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 6);
    notifCache = items;
    const count = (failed.total || 0) + (pending.total || 0);
    $('notif-count').hidden = count === 0;
    $('notif-count').textContent = count > 99 ? '99+' : String(count);
    renderNotifications();
  } catch { /* notifications are optional */ }
}

function renderNotifications() {
  const list = $('notif-list');
  if (!list) return;
  if (!notifCache.length) {
    list.innerHTML = '<div class="empty">' + esc(t('notif_empty')) + '</div>';
    return;
  }
  list.innerHTML = notifCache.map((ev) => {
    const st = ev.status || 'success';
    return '<div class="notif-item" onclick="showView(\'history\');closeNotifications()">' +
      '<div class="n-title"><span>' + esc(eventLabel(ev.event_type)) + '</span>' +
      '<span class="badge ' + statusClass(st) + '">' + esc(statusLabel(st)) + '</span></div>' +
      '<div class="n-text">' + esc((ev.device || '—') + ' — ' + summarizePayload(ev)) + '</div></div>';
  }).join('');
}

function toggleNotifications() {
  const p = $('notif-panel');
  p.hidden = !p.hidden;
  if (!p.hidden) loadNotifications();
}
function closeNotifications() { const p = $('notif-panel'); if (p) p.hidden = true; }

let safetyData = null;

function renderSettings(s) {
  const st = s || statusCache || {};
  const adb = st.adb || {}, ios = st.ios || {}, ai = st.ai || {};
  $('settings-info').innerHTML = kvRows([
    [t('settings_version'), 'v' + (st.version || '1.1.0')],
    [t('settings_adb'), adb.available ? (adb.path || t('settings_available')) : t('settings_unavailable')],
    [t('settings_ios'), ios.available ? t('settings_available') : t('settings_unavailable')],
    [t('settings_ai'), (ai.label || '—') + (ai.model ? ' (' + ai.model + ')' : '')],
  ]);
  const actions = (safetyData && safetyData.actions) || [];
  $('settings-actions').innerHTML = actions.length ? actions.map((a) => {
    const name = i18nOr('act_' + a.id + '_name', a.description);
    return '<div class="action-item"><div class="action-item-head"><strong>' + esc(name) + '</strong>' +
      '<span class="badge ' + (a.risk === 'read_only' ? 'ok' : 'warn') + '">' + esc(t('risk_' + a.risk)) + '</span></div>' +
      '<div class="action-meta" style="margin:6px 0 0"><span class="badge ' + (a.requires_approval ? 'warn' : 'muted') + '">' +
      esc(a.requires_approval ? t('act_needs_approval') : t('act_no_approval')) + '</span></div></div>';
  }).join('') : '<div class="empty">' + esc(t('settings_no_actions')) + '</div>';
}

function openSettings() {
  $('settings-modal').hidden = false;
  renderSettings(statusCache);
  loadSafety();
}
function closeSettings() { $('settings-modal').hidden = true; }

async function loadSafety() {
  try {
    safetyData = await call('/api/safety');
    renderActionCards();
    if (!$('settings-modal').hidden) renderSettings(statusCache);
  } catch { /* keep unavailable placeholders */ }
}

/* ---------- dashboard ---------- */
let statsCache = null;
let dashRecentCache = [];

function renderStats(s) {
  const ready = devicesAll.filter((d) => d.state === 'device').length;
  $('stat-devices').textContent = ready;
  $('stat-devices-sub').textContent = devicesAll.length > ready
    ? t('stat_devices_other', { n: devicesAll.length - ready }) : t('stat_devices_ready');
  $('stat-total').textContent = s.total;
  $('stat-today').textContent = t('stat_today', { n: s.today });
  $('stat-success').textContent = s.success;
  $('stat-failed').textContent = s.failed;
  $('stat-pending').textContent = s.pending;
}

async function loadStats() {
  try {
    statsCache = await call('/api/stats');
    renderStats(statsCache);
  } catch { /* stats are optional */ }
}

function renderDashboardRecent() {
  $('dash-recent-empty').hidden = dashRecentCache.length > 0;
  $('dash-recent').innerHTML = dashRecentCache.map((ev) => {
    const st = ev.status || 'success';
    return '<div class="recent-item"><div class="r-main">' +
      '<span class="badge ' + statusClass(st) + '">' + esc(statusLabel(st)) + '</span>' +
      '<span class="r-title">' + esc(eventLabel(ev.event_type)) + '</span>' +
      '<span class="r-text">' + esc((ev.device || '—') + ' — ' + summarizePayload(ev)) + '</span>' +
      '</div><span class="r-time">' + esc(fmtTime(ev.created_at)) + '</span></div>';
  }).join('');
}

async function loadDashboardRecent() {
  try {
    const data = await call('/api/history/query?limit=5');
    dashRecentCache = data.items || [];
    renderDashboardRecent();
  } catch { /* optional */ }
}

function refreshActivity() {
  loadStats();
  loadDashboardRecent();
  loadNotifications();
  loadTransferHistory();
  if (currentView === 'history') loadHistory(false);
}

function renderDashDevice() {
  const box = $('dash-device');
  if (!box) return;
  const dev = devicesAll.find((d) => d.state === 'device' && d.id === selectedSerial);
  if (!selectedSerial || !dev) {
    box.innerHTML = '<div class="empty">' + esc(t('device_none_selected')) + '</div>';
    return;
  }
  const info = selectedDeviceInfo && selectedDeviceInfo.serial === selectedSerial ? selectedDeviceInfo : null;
  const b = (info && info.battery) || {}, st = (info && info.storage) || {};
  const rows = [
    [t('field_serial'), dev.id],
    [t('field_model'), info ? (((info.manufacturer ? info.manufacturer + ' ' : '') + (info.model || deviceLabel(dev))).trim()) : deviceLabel(dev)],
  ];
  if (info) {
    rows.push([t('field_android'), info.android_version ? (info.android_version + (info.sdk ? ' (API ' + info.sdk + ')' : '')) : '—']);
    rows.push([t('field_battery'), b.level_percent !== undefined ? (b.level_percent + '%' + (b.status ? ' • ' + b.status : '')) : '—']);
    rows.push([t('field_storage'), st.used_percent !== undefined ? (st.used_percent + '%') : '—']);
  }
  box.innerHTML = '<div class="dash-device-kv">' + kvRows(rows) + '</div>' +
    (info ? '' : '<p class="hint">' + esc(t('dash_device_loading')) + '</p>');
}

/* ---------- devices ---------- */
let devicesAll = [];
let selectedSerial = '';
let selectedDeviceInfo = null;

function deviceLabel(d) {
  const m = /model:(\S+)/.exec(d.details || '');
  return m ? m[1].replace(/_/g, ' ') : (d.details || 'Android');
}

function stateLabel(state) {
  if (state === 'device') return t('state_ready');
  if (state === 'unauthorized') return t('state_unauthorized');
  if (state === 'offline') return t('state_offline');
  return state || '—';
}

function kvRows(pairs) {
  return '<div class="kv">' + pairs.map(([k, v]) =>
    '<div class="kv-row"><span>' + esc(k) + '</span><span>' + esc(v ?? '—') + '</span></div>').join('') + '</div>';
}

function renderDevices() {
  const wrap = $('device-list');
  if (!wrap) return;
  wrap.replaceChildren();
  const ready = devicesAll.filter((d) => d.state === 'device');
  $('device-count-badge').textContent = ready.length + ' / ' + devicesAll.length;
  $('device-empty').hidden = devicesAll.length > 0;
  devicesAll.forEach((d) => {
    const isReady = d.state === 'device';
    const row = document.createElement('label');
    row.className = 'device' + (isReady ? '' : ' disabled') + (isReady && d.id === selectedSerial ? ' selected' : '');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'device';
    radio.value = d.id;
    radio.disabled = !isReady;
    radio.checked = isReady && d.id === selectedSerial;
    radio.addEventListener('change', () => selectDevice(d.id));
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.innerHTML = '<span class="name">' + esc(d.id) + '</span>' +
      '<span class="detail">' + esc(deviceLabel(d)) + ' — ' + esc(d.details || '') + '</span>';
    const badge = document.createElement('span');
    badge.className = 'badge ' + (isReady ? 'ok' : (d.state === 'unauthorized' ? 'warn' : 'danger'));
    badge.textContent = stateLabel(d.state);
    row.append(radio, meta, badge);
    wrap.appendChild(row);
  });
  updateSelectedMessage();
}

function selectDevice(id) {
  selectedSerial = id;
  selectedDeviceInfo = null;
  renderDevices();
  renderDeviceDetail();
  renderDashDevice();
  loadDeviceInfo(id);
}

function deselectDevice() {
  selectedSerial = '';
  selectedDeviceInfo = null;
  renderDevices();
  renderDeviceDetail();
  renderDashDevice();
  toast(t('toast_deselected'), 'ok');
}

function updateSelectedMessage() {
  updateServiceMessage();
  const ready = devicesAll.filter((d) => d.state === 'device');
  const msg = $('selected-msg');
  if (msg) {
    if (!selectedSerial) {
      msg.textContent = ready.length > 1 ? t('diag_multi_msg') : t('diag_choose_msg');
    } else {
      const d = ready.find((x) => x.id === selectedSerial);
      msg.textContent = d ? t('device_selected_msg', { id: d.id, model: deviceLabel(d) })
        : t('device_selected_not_ready');
    }
  }
  const ok = !!selectedSerial && devicesAll.some((d) => d.state === 'device' && d.id === selectedSerial);
  if ($('btn-diagnose')) $('btn-diagnose').disabled = !ok;
  if ($('btn-frp')) $('btn-frp').disabled = !ok;
  if ($('btn-deselect')) $('btn-deselect').disabled = !selectedSerial;
  renderActionCards();
  updateTransferButton();
  updateDirectionSafe();
  renderDashDevice();
}

function updateFrpButton() {
  const ok = !!selectedSerial && devicesAll.some((d) => d.state === 'device' && d.id === selectedSerial);
  if ($('btn-frp')) $('btn-frp').disabled = !ok;
}

async function loadDeviceInfo(serial) {
  if (!serial) { selectedDeviceInfo = null; renderDeviceDetail(); renderDashDevice(); return; }
  selectedDeviceInfo = null;
  renderDeviceDetail();
  renderDashDevice();
  try {
    const info = await call('/api/device/info?serial=' + encodeURIComponent(serial));
    if (serial !== selectedSerial) return;
    selectedDeviceInfo = info;
  } catch (e) {
    if (serial === selectedSerial) selectedDeviceInfo = { serial, error: e.message };
  }
  renderDeviceDetail();
  renderDashDevice();
}

function renderDeviceDetail() {
  const empty = $('device-detail-empty'), box = $('device-detail');
  if (!empty || !box) return;
  if (!selectedSerial) { empty.hidden = false; box.hidden = true; return; }
  empty.hidden = true;
  box.hidden = false;
  const info = selectedDeviceInfo;
  if (!info || info.serial !== selectedSerial) {
    box.innerHTML = '<div class="progress"><div class="spinner"></div><span>' + esc(t('loading')) + '</span></div>';
    return;
  }
  if (info.error) {
    box.innerHTML = '<div class="alert danger">' + esc(info.error) + '</div>';
    return;
  }
  const b = info.battery || {}, st = info.storage || {};
  const rows = [
    [t('field_manufacturer'), info.manufacturer || '—'],
    [t('field_model'), info.model || '—'],
    [t('field_android'), info.android_version ? (info.android_version + (info.sdk ? ' (API ' + info.sdk + ')' : '')) : '—'],
    [t('field_serial'), info.serial],
    [t('field_connection'), info.connection || '—'],
    [t('field_auth'), info.authorized ? t('auth_yes') : t('auth_no')],
    [t('field_state'), stateLabel(info.state)],
    [t('field_battery'), b.level_percent !== undefined
      ? (b.level_percent + '%' + (b.status ? ' • ' + b.status : '') + (b.temperature_c !== undefined ? ' • ' + b.temperature_c + '°C' : ''))
      : '—'],
    [t('field_storage'), st.used_percent !== undefined
      ? t('storage_used', { used: st.used_percent, used_text: st.used || '—', total: st.size || '—', free: st.available || '—' })
      : '—'],
  ];
  box.innerHTML = kvRows(rows) + (info.authorized ? '' : '<p class="hint">' + esc(t('dev_auth_hint')) + '</p>');
}

async function scanDevices(silent) {
  setLoading('btn-scan', true);
  if (!silent && $('discover-msg')) $('discover-msg').textContent = t('discover_scanning');
  try {
    const data = await call('/api/devices');
    devicesAll = data.all || data.android || [];
    const ready = devicesAll.filter((d) => d.state === 'device');
    const prev = selectedSerial;
    selectedSerial = ready.length === 1 ? ready[0].id
      : (ready.some((d) => d.id === prev) ? prev : (ready.length > 1 ? prev : ''));
    if (selectedSerial !== prev) selectedDeviceInfo = null;
    renderDevices();
    let msg;
    if (data.message) msg = data.message;
    else if (ready.length === 0) msg = t('discover_none');
    else if (ready.length === 1) msg = t('discover_one');
    else msg = t('discover_many', { n: ready.length });
    if ($('discover-msg')) $('discover-msg').textContent = msg;
    updateAndroidPill();
    renderStats(statsCache || { total: 0, today: 0, success: 0, failed: 0, pending: 0 });
    if (selectedSerial) await loadDeviceInfo(selectedSerial);
    else { renderDeviceDetail(); renderDashDevice(); }
    syncTransferDevices();
    updateSelectedMessage();
    refreshActivity();
  } catch (e) {
    if ($('discover-msg')) $('discover-msg').textContent = t('toast_error') + ': ' + e.message;
    toast(t('toast_scan_failed', { msg: e.message }), 'danger');
  } finally {
    setLoading('btn-scan', false);
    setLoading('btn-refresh', false);
  }
}

/* ---------- iPhone ---------- */
async function checkIos(targetId) {
  const id = targetId || 'ios-result';
  const box = $(id);
  if (!box) return;
  if (id === 'diag-ios-result') $('diag-ios-card').hidden = false;
  setLoading('btn-ios', true);
  box.innerHTML = '<div class="progress"><div class="spinner"></div><span>' + esc(t('ios_scanning')) + '</span></div>';
  try {
    const d = await call('/api/ios');
    renderIos(box, d);
    toast(d.available ? t('toast_ios_done') : t('toast_ios_missing'), d.available ? 'ok' : 'warn');
    refreshActivity();
  } catch (e) {
    box.innerHTML = '<div class="alert danger">' + esc(t('toast_error')) + ': ' + esc(e.message) + '</div>';
  } finally {
    setLoading('btn-ios', false);
  }
}

function renderIos(box, d) {
  let html = '<p>' + esc(d.message || '') + '</p>';
  if (d.devices && d.devices.length) {
    html += '<ul>' + d.devices.map((x) =>
      '<li>' + esc(x.name) + ' — <code>' + esc(x.id) + '</code> (' + esc(x.connection) + ')</li>').join('') + '</ul>';
  }
  if (d.next_steps && d.next_steps.length) {
    html += '<p>' + esc(t('ios_next_steps')) + '</p><ul>' +
      d.next_steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>';
  }
  if (d.cli_help_excerpt) {
    html += '<details><summary>' + esc(t('ios_cli')) + '</summary><pre>' + esc(d.cli_help_excerpt) + '</pre></details>';
  }
  box.innerHTML = html;
}

/* ---------- diagnostics ---------- */
let lastReport = null;
let activeTab = 'summary';

function reportStat(label, value, sub = '', cls = '') {
  return '<div class="stat ' + cls + '"><div class="label">' + esc(label) + '</div>' +
    '<div class="value">' + esc(value) + '</div>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>';
}

function renderReport() {
  const r = lastReport;
  if (!r) return;
  $('report-empty').hidden = true;
  $('report').hidden = false;
  const props = r.properties || {};
  const name = [props['ro.product.manufacturer'], props['ro.product.model']].filter(Boolean).join(' ');
  $('report-title').textContent = (name || 'Android') + ' — ' + r.serial;
  const s = r.summary || {};
  const b = s.battery || {}, st = s.storage || {}, p = s.packages || {}, lg = s.logcat || {};

  let stats = '';
  if (b.level_percent !== undefined) {
    stats += reportStat(t('rs_battery'), b.level_percent + '%',
      (b.status || '') + (b.temperature_c !== undefined ? ' • ' + b.temperature_c + '°C' : ''),
      b.level_percent <= 15 ? 'warn' : '');
  } else {
    stats += reportStat(t('rs_battery'), '—', t('rs_unavailable'));
  }
  stats += reportStat(t('rs_battery_health'), b.health || '—',
    b.voltage_mv ? t('rs_voltage', { v: b.voltage_mv }) : '');
  if (st.used_percent !== undefined) {
    stats += reportStat(t('rs_storage'), st.used_percent + '%',
      t('rs_storage_sub', { free: st.available || '—', size: st.size || '—' }),
      st.used_percent >= 90 ? 'warn' : '');
  } else {
    stats += reportStat(t('rs_storage'), '—', t('rs_unavailable'));
  }
  stats += reportStat(t('rs_packages'), p.count !== undefined && !p.error ? p.count : '—', t('rs_packages_sub'));
  stats += reportStat(t('rs_log_errors'), lg.errors !== undefined ? lg.errors : '—',
    t('rs_log_sub', { lines: lg.lines || 0, warns: lg.warnings || 0 }), (lg.errors || 0) >= 20 ? 'warn' : '');
  $('report-stats').innerHTML = stats;

  const tabs = [
    ['summary', t('tab_summary')], ['device', t('tab_device')], ['battery', t('tab_battery')],
    ['storage', t('tab_storage')], ['packages', t('tab_packages')], ['logcat', t('tab_logcat')], ['raw', t('tab_raw')],
  ];
  if (!tabs.some((x) => x[0] === activeTab)) activeTab = 'summary';
  $('report-tabs').innerHTML = tabs.map(([id, label]) =>
    '<button class="tab' + (id === activeTab ? ' active' : '') + '" role="tab" data-tab="' + id + '">' + esc(label) + '</button>').join('');
  $('report-tabs').querySelectorAll('.tab').forEach((btn) =>
    btn.addEventListener('click', () => { activeTab = btn.dataset.tab; renderReport(); }));

  const body = $('report-body');
  if (activeTab === 'summary') {
    const tags = (lg.top_tags || []).map((x) => x.tag + ' (' + x.count + ')').join('، ');
    body.innerHTML = kvRows([
      [t('prop_platform'), r.platform],
      [t('prop_serial'), r.serial],
      [t('prop_version'), props['ro.build.version.release'] || '—'],
      [t('prop_api'), props['ro.build.version.sdk'] || '—'],
      [t('prop_top_tags'), tags || '—'],
    ]);
  } else if (activeTab === 'device') {
    const labels = {
      'ro.product.manufacturer': t('prop_manufacturer'), 'ro.product.model': t('prop_model'),
      'ro.build.version.release': t('prop_android'), 'ro.build.version.sdk': t('prop_sdk'),
      'ro.build.fingerprint': t('prop_fingerprint'),
    };
    body.innerHTML = kvRows(Object.entries(labels).map(([k, l]) => [l, props[k] || '—']));
  } else if (activeTab === 'battery') {
    body.innerHTML = '<pre>' + esc(r.battery) + '</pre>';
  } else if (activeTab === 'storage') {
    body.innerHTML = '<pre>' + esc(r.storage) + '</pre>';
  } else if (activeTab === 'packages') {
    body.innerHTML = (p.names && p.names.length)
      ? '<div class="kv">' + p.names.map((n) => '<div class="kv-row"><span>' + esc(n) + '</span></div>').join('') + '</div>'
      : '<pre>' + esc(r.third_party_packages) + '</pre>';
  } else if (activeTab === 'logcat') {
    body.innerHTML = '<pre>' + esc(r.logcat_sample) + '</pre>';
  } else {
    body.innerHTML = '<pre>' + esc(JSON.stringify(r, null, 2)) + '</pre>';
  }
}

async function diagnose(tab) {
  if (!selectedSerial) { toast(t('toast_select_device'), 'warn'); return; }
  setLoading('btn-diagnose', true);
  $('progress').hidden = false;
  $('report-empty').hidden = true;
  $('report').hidden = true;
  try {
    lastReport = await call('/api/diagnose', {
      method: 'POST', body: JSON.stringify({ serial: selectedSerial }),
    });
    activeTab = tab || 'summary';
    renderReport();
    $('ai-msg').textContent = t('ai_ready');
    toast(t('toast_diag_done'), 'ok');
    refreshActivity();
  } catch (e) {
    $('report-empty').hidden = false;
    $('report-empty').textContent = t('report_failed', { msg: e.message });
    toast(t('toast_diag_failed', { msg: e.message }), 'danger');
  } finally {
    $('progress').hidden = true;
    setLoading('btn-diagnose', false);
  }
}

function copyReport() {
  navigator.clipboard.writeText(JSON.stringify(lastReport, null, 2))
    .then(() => toast(t('toast_copied'), 'ok'))
    .catch(() => toast(t('toast_copy_failed'), 'danger'));
}

function downloadReport() {
  if (!lastReport) return;
  const blob = new Blob([JSON.stringify(lastReport, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'autorepair-' + lastReport.serial + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast(t('toast_downloaded'), 'ok');
}

/* diagnostic cards powered by existing backend endpoints */
function quickSectionHtml(r) {
  const statusKey = { ok: 'ss_ok', warn: 'ss_warn', unknown: 'ss_unknown', info: 'ss_info' }[r.status] || '';
  const cls = { ok: 'ok', warn: 'warn', unknown: 'danger', info: 'info' }[r.status] || '';
  return '<div class="card-head"><h3>' + esc(r.name) + '</h3>' +
    '<span class="badge ' + cls + '">' + esc(t(statusKey) || r.status || '') + '</span></div>' +
    (r.summary ? '<p class="service-note">' + esc(r.summary) + '</p>' : '') +
    kvRows((r.fields || []).map((f) => [f.label, f.value]));
}

function renderQuickSummary(kind) {
  if (!lastReport) return;
  const s = lastReport.summary || {};
  let title = '', rows = [];
  if (kind === 'storage') {
    const st = s.storage || {};
    title = t('card_storage_t');
    rows = st.used_percent !== undefined ? [
      [t('field_storage'), st.used_percent + '%'],
      [t('tab_storage') + ' — ' + t('rs_unavailable'), st.available ? (st.used + ' / ' + st.size) : '—'],
    ] : [[t('field_storage'), '—']];
  } else if (kind === 'apps') {
    const p = s.packages || {};
    title = t('card_apps_t');
    rows = [[t('rs_packages'), p.count !== undefined && !p.error ? p.count : '—']];
  } else if (kind === 'logs') {
    const lg = s.logcat || {};
    title = t('card_logs_t');
    rows = [
      [t('rs_log_errors'), lg.errors !== undefined ? lg.errors : '—'],
      [t('props_log_warns'), lg.warnings !== undefined ? lg.warnings : '—'],
      [t('props_log_lines'), lg.lines !== undefined ? lg.lines : '—'],
      [t('prop_top_tags'), (lg.top_tags || []).map((x) => x.tag + ' (' + x.count + ')').join('، ') || '—'],
    ];
  }
  const box = $('diag-quick');
  box.hidden = false;
  box.innerHTML = '<div class="card-head"><h3>' + esc(title) + '</h3>' +
    '<button class="btn small ghost" onclick="document.getElementById(\'report\').scrollIntoView({behavior:\'smooth\'})">' +
    esc(t('btn_details')) + '</button></div>' + kvRows(rows);
}

async function runQuickCard(kind) {
  if (kind === 'storage' || kind === 'apps' || kind === 'logs') {
    if (!selectedSerial) { toast(t('toast_select_device'), 'warn'); return; }
    const tabMap = { storage: 'storage', apps: 'packages', logs: 'logcat' };
    if (!lastReport || lastReport.serial !== selectedSerial) {
      await diagnose(tabMap[kind]);
    } else {
      activeTab = tabMap[kind];
      renderReport();
      $('report').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (lastReport) renderQuickSummary(kind);
    return;
  }
  if (kind === 'battery' || kind === 'network') {
    if (!selectedSerial) { toast(t('toast_select_device'), 'warn'); return; }
    const box = $('diag-quick');
    box.hidden = false;
    box.innerHTML = '<div class="progress"><div class="spinner"></div><span>' + esc(t('progress_diag')) + '</span></div>';
    try {
      const r = await call('/api/service/test', {
        method: 'POST',
        body: JSON.stringify({ serial: selectedSerial, test: kind === 'battery' ? 'charging' : 'network' }),
      });
      box.innerHTML = quickSectionHtml(r);
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      refreshActivity();
    } catch (e) {
      box.innerHTML = '<div class="alert danger">' + esc(e.message) + '</div>';
      toast(t('toast_error') + ': ' + e.message, 'danger');
    }
    return;
  }
  if (kind === 'security') {
    if (!selectedSerial) { toast(t('toast_select_device'), 'warn'); return; }
    const box = $('diag-quick');
    box.hidden = false;
    box.innerHTML = '<div class="progress"><div class="spinner"></div><span>' + esc(t('frp_scanning')) + '</span></div>';
    try {
      const r = await call('/api/frp?serial=' + encodeURIComponent(selectedSerial));
      frpResult = r;
      renderFrp(r);
      box.innerHTML = '<div class="card-head"><h3>' + esc(t('card_security_t')) + '</h3>' +
        '<button class="btn small ghost" onclick="showView(\'frp\')">' + esc(t('btn_details')) + '</button></div>' +
        '<div class="analysis-head"><span class="badge ' + (r.state === 'setup_wizard' ? 'warn' : 'ok') + '">' +
        esc(r.state === 'setup_wizard' ? t('frp_state_setup') : t('frp_state_ready')) + '</span>' +
        '<span class="badge">' + esc(t('badge_readonly')) + '</span></div>' +
        '<p class="frp-summary">' + esc(r.summary) + '</p>' +
        kvRows((r.indicators || []).map((x) => [x.label, x.value]));
      refreshActivity();
    } catch (e) {
      box.innerHTML = '<div class="alert danger">' + esc(e.message) + '</div>';
      toast(t('toast_error') + ': ' + e.message, 'danger');
    }
  }
}

/* ---------- FRP ---------- */
let frpResult = null;

async function checkFrp() {
  if (!selectedSerial) { toast(t('toast_select_device'), 'warn'); return; }
  setLoading('btn-frp', true);
  $('frp-empty').hidden = false;
  $('frp-empty').innerHTML = '<div class="progress"><div class="spinner"></div><span>' + esc(t('frp_scanning')) + '</span></div>';
  $('frp-result').hidden = true;
  try {
    const r = await call('/api/frp?serial=' + encodeURIComponent(selectedSerial));
    frpResult = r;
    renderFrp(r);
    refreshActivity();
  } catch (e) {
    $('frp-empty').textContent = t('toast_error') + ': ' + e.message;
    toast(t('toast_frp_failed', { msg: e.message }), 'danger');
  } finally {
    setLoading('btn-frp', false);
  }
}

function renderFrp(r) {
  $('frp-empty').hidden = true;
  const box = $('frp-result');
  box.hidden = false;
  const stateBadge = r.state === 'setup_wizard'
    ? '<span class="badge warn">' + esc(t('frp_state_setup')) + '</span>'
    : '<span class="badge ok">' + esc(t('frp_state_ready')) + '</span>';
  box.innerHTML =
    '<div class="analysis-head">' + stateBadge + '<span class="badge">' + esc(t('badge_readonly')) + '</span>' +
      '<span class="badge muted">' + esc(r.serial) + '</span></div>' +
    '<p class="frp-summary">' + esc(r.summary) + '</p>' +
    '<h3 class="sub">' + esc(t('frp_indicators')) + '</h3>' +
    kvRows((r.indicators || []).map((x) => [x.label, x.value])) +
    '<h3 class="sub">' + esc(t('frp_guidance')) + '</h3>' +
    '<ol class="guidance">' + (r.guidance || []).map((g) => {
      const safe = esc(g).replace(/(https?:\/\/[^\s]+)/g,
        '<a href="$1" target="_blank" rel="noopener">$1</a>');
      return '<li>' + safe + '</li>';
    }).join('') + '</ol>';
}

/* ---------- AI analysis ---------- */
let lastAnalysis = null;
const CONF_KEYS = { low: 'conf_low', medium: 'conf_medium', high: 'conf_high' };
const SEV_KEYS = { danger: 'sev_danger', warn: 'sev_warn', info: 'sev_info', ok: 'sev_ok' };

async function analyze() {
  if (!lastReport) { toast(t('toast_need_report'), 'warn'); return; }
  setLoading('btn-analyze', true);
  $('analysis-empty').hidden = false;
  $('analysis-empty').innerHTML = '<div class="progress"><div class="spinner"></div><span>' + esc(t('ai_analyzing')) + '</span></div>';
  $('analysis').hidden = true;
  try {
    const r = await call('/api/analyze', {
      method: 'POST', body: JSON.stringify({ report: lastReport }),
    });
    lastAnalysis = r;
    renderAnalysis(r);
    refreshActivity();
  } catch (e) {
    $('analysis-empty').textContent = t('toast_error') + ': ' + e.message;
    toast(t('toast_ai_failed', { msg: e.message }), 'danger');
  } finally {
    setLoading('btn-analyze', false);
  }
}

function analyzeFromReport() { showView('ai'); analyze(); }

function renderAnalysis(r) {
  $('analysis-empty').hidden = true;
  $('analysis').hidden = false;
  $('analysis-provider').textContent = r.provider === 'rules-only' ? t('provider_rules') : (r.provider || '—');
  const conf = $('analysis-confidence');
  conf.textContent = r.confidence ? (t(CONF_KEYS[r.confidence] || '') || r.confidence) : '';
  conf.className = 'badge ' + (r.confidence === 'low' ? 'warn' : 'ok');
  $('analysis-text').textContent = r.analysis || (r.error ? '' : '—');
  const err = $('analysis-error');
  if (r.error && !r.analysis) {
    err.hidden = false; err.textContent = r.error; err.className = 'alert danger';
  } else if (r.error) {
    err.hidden = false; err.textContent = r.error; err.className = 'alert warn';
  } else {
    err.hidden = true;
  }
  const list = $('findings');
  list.replaceChildren();
  (r.findings || []).forEach((f) => {
    const li = document.createElement('li');
    li.className = f.severity || 'info';
    li.innerHTML = '<div class="f-title">' + esc(f.title) +
      ' <span class="badge ' + ({ danger: 'danger', warn: 'warn', ok: 'ok' }[f.severity] || 'info') + '">' +
      esc(t(SEV_KEYS[f.severity] || 'sev_info')) + '</span></div>' +
      '<div class="f-detail">' + esc(f.detail) + '</div>';
    list.appendChild(li);
  });
  if (!list.children.length) {
    list.innerHTML = '<li class="empty-note">' + esc(t('ai_no_findings')) + '</li>';
  }
}

/* ---------- repair actions ---------- */
const ACTION_CATEGORY = { android_reboot: 'system', android_transfer: 'storage' };

function renderActionCards() {
  if (!safetyData) return;
  const actions = safetyData.actions || [];
  const byCat = { power: [], system: [], network: [], storage: [], apps: [], performance: [] };
  actions.forEach((a) => {
    const cat = ACTION_CATEGORY[a.id] || 'system';
    byCat[cat].push(a);
  });
  Object.keys(byCat).forEach((cat) => {
    const list = document.querySelector('[data-list="' + cat + '"]');
    if (!list) return;
    if (!byCat[cat].length) {
      list.innerHTML = '<div class="action-unavailable">' + esc(t('act_unavailable')) + '</div>';
      return;
    }
    list.innerHTML = byCat[cat].map((a) => {
      const name = i18nOr('act_' + a.id + '_name', a.description);
      const desc = i18nOr('act_' + a.id + '_desc', a.description);
      const risk = i18nOr('risk_' + (a.risk || 'reversible'), a.risk || '');
      const needs = a.requires_approval ? t('act_needs_approval') : t('act_no_approval');
      let btn = '';
      if (a.id === 'android_reboot') {
        const ok = !!selectedSerial && devicesAll.some((d) => d.state === 'device' && d.id === selectedSerial);
        btn = '<button class="btn small danger-outline" onclick="openReboot()" ' + (ok ? '' : 'disabled') + '>' +
          esc(t('act_run_reboot')) + '</button>';
      } else if (a.id === 'android_transfer') {
        btn = '<button class="btn small" onclick="showView(\'transfer\')">' + esc(t('act_open_transfer')) + '</button>';
      }
      return '<div class="action-item"><div class="action-item-head"><strong>' + esc(name) + '</strong>' +
        '<span class="badge ' + (a.risk === 'read_only' ? 'ok' : 'warn') + '">' + esc(risk) + '</span></div>' +
        '<p class="action-desc">' + esc(desc) + '</p>' +
        '<div class="action-meta"><span class="badge ' + (a.requires_approval ? 'warn' : 'muted') + '">' + esc(needs) + '</span></div>' +
        btn + '</div>';
    }).join('');
  });
}

function openReboot() {
  if (!selectedSerial) { toast(t('toast_select_device'), 'warn'); return; }
  $('confirm-device').textContent = selectedSerial;
  $('confirm-modal').hidden = false;
  $('confirm-reboot').disabled = false;
  $('confirm-reboot').focus();
}
function closeReboot() { $('confirm-modal').hidden = true; }

async function confirmReboot() {
  setLoading('confirm-reboot', true);
  try {
    const r = await call('/api/action', {
      method: 'POST',
      body: JSON.stringify({ action_id: 'android_reboot', serial: selectedSerial, approved: true }),
    });
    closeReboot();
    const box = $('action-result');
    box.hidden = false;
    box.className = 'alert ' + (r.status === 'submitted' ? 'ok' : 'warn');
    box.textContent = r.message || r.status;
    toast(r.message || t('toast_reboot_sent'), r.status === 'submitted' ? 'ok' : 'warn');
    refreshActivity();
  } catch (e) {
    $('action-result').hidden = false;
    $('action-result').className = 'alert danger';
    $('action-result').textContent = t('toast_reboot_failed', { msg: e.message });
    toast(t('toast_reboot_failed', { msg: e.message }), 'danger');
  } finally {
    setLoading('confirm-reboot', false);
  }
}

/* ---------- file transfer ---------- */
let transferPoll = null;
let transferJobId = null;
let transferTargets = null;
let transferSample = null;
let transferHistoryCache = [];

function transferTargetType() { return $('transfer-target-type').value; }

function fmtBytes(n) {
  if (!n) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0, v = n;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return (i === 0 ? v : v.toFixed(1)) + ' ' + units[i];
}

function updateTransferDirection() {
  const el = $('transfer-direction');
  if (!el) return;
  const type = transferTargetType();
  const src = $('src-serial').value;
  const dst = type === 'phone' ? $('dst-serial').value
    : (type === 'computer' ? $('transfer-computer-path').value.trim() : $('transfer-usb-path').value);
  const shown = dst || t('tr_choose_target');
  const typeLabel = type === 'phone' ? t('tr_type_phone') : (type === 'computer' ? t('tr_type_computer') : t('tr_type_usb'));
  el.innerHTML = '<span class="ico">' + ICONS.transfer + '</span><span>' + esc(t('tr_direction')) + ':</span>' +
    '<strong>' + esc(src || '—') + '</strong><span>→</span><strong>' + esc(shown) + '</strong>' +
    '<span class="badge muted">' + esc(typeLabel) + '</span>';
}

function updateDirectionSafe() {
  if ($('transfer-direction')) updateTransferDirection();
}

function syncTransferDevices() {
  const src = $('src-serial'), dst = $('dst-serial');
  if (!src || !dst) return;
  const ready = devicesAll.filter((d) => d.state === 'device');
  const type = transferTargetType();
  const prevSrc = src.value, prevDst = dst.value;
  [src, dst].forEach((sel) => {
    sel.replaceChildren(new Option(t('tr_choose_source'), ''));
    ready.forEach((d) => sel.add(new Option(d.id + ' — ' + deviceLabel(d), d.id)));
  });
  if (ready.length >= 1) {
    src.value = ready.some((d) => d.id === prevSrc) ? prevSrc : ready[0].id;
    if (ready.length >= 2) {
      dst.value = ready.some((d) => d.id === prevDst) && prevDst !== src.value
        ? prevDst : ready.find((d) => d.id !== src.value).id;
    }
  }
  $('dst-phone-field').hidden = type !== 'phone';
  $('dst-computer-field').hidden = type !== 'computer';
  $('dst-usb-field').hidden = type !== 'usb';
  const phoneOk = type !== 'phone' || ready.length >= 2;
  const msg = $('transfer-msg');
  if (ready.length >= 1 && phoneOk) {
    msg.textContent = type === 'phone' ? t('tr_ready_phone') : t('tr_ready_local');
    $('btn-transfer-folders').disabled = false;
  } else {
    if (ready.length === 0) msg.textContent = t('tr_phone_missing');
    else if (type === 'phone' && ready.length === 1) msg.textContent = t('tr_need_two');
    else msg.textContent = t('tr_connect_first');
    $('btn-transfer-folders').disabled = true;
    if ($('btn-transfer-start')) $('btn-transfer-start').disabled = true;
    $('transfer-folders').replaceChildren();
  }
  updateTransferDirection();
  updateTransferButton();
}

function onTargetTypeChange() {
  syncTransferDevices();
  if (transferTargetType() !== 'phone' && !transferTargets) loadTransferTargets();
  else updateTransferTargetsUi();
}

function updateTransferTargetsUi() {
  if (!transferTargets) return;
  const data = transferTargets;
  const list = $('computer-folders');
  list.replaceChildren();
  (data.folders || []).forEach((f) => list.appendChild(new Option(f.name, f.path)));
  const usb = $('transfer-usb-path');
  const prev = usb.value;
  usb.replaceChildren(new Option(t('tr_choose_usb'), ''));
  (data.drives || []).forEach((d) => usb.add(new Option(
    d.label + ' (' + d.path + ') — ' + d.free_text + ' / ' + d.size, d.path)));
  if (prev && (data.drives || []).some((d) => d.path === prev)) usb.value = prev;
  if (transferTargetType() === 'computer' && !$('transfer-computer-path').value && data.folders && data.folders.length) {
    $('transfer-computer-path').value = data.folders[0].path;
  }
  if (transferTargetType() === 'usb' && !(data.drives || []).length) {
    $('transfer-msg').textContent = t('tr_no_usb');
  }
  updateTransferDirection();
  updateTransferButton();
}

async function loadTransferTargets() {
  try {
    transferTargets = await call('/api/transfer/targets');
    updateTransferTargetsUi();
  } catch (e) {
    toast(t('toast_paths_failed', { msg: e.message }), 'danger');
  }
}

async function loadTransferFolders() {
  const serial = $('src-serial').value;
  const dst = $('dst-serial').value;
  const type = transferTargetType();
  const box = $('transfer-folders');
  $('btn-transfer-start').disabled = true;
  if (!serial) { box.replaceChildren(); return; }
  if (type === 'phone' && dst === serial) {
    $('transfer-msg').textContent = t('tr_same_devices');
    box.replaceChildren();
    return;
  }
  $('btn-transfer-folders').disabled = true;
  box.innerHTML = '<div class="progress"><div class="spinner"></div><span>' + esc(t('tr_scanning_folders')) + '</span></div>';
  try {
    const data = await call('/api/transfer/folders?serial=' + encodeURIComponent(serial));
    if (!data.folders.length) {
      box.innerHTML = '<div class="empty">' + esc(t('tr_no_folders')) + '</div>';
      $('transfer-msg').textContent = t('tr_no_folders_allow');
      return;
    }
    box.replaceChildren();
    data.folders.forEach((f) => {
      const label = document.createElement('label');
      label.className = 'folder';
      label.innerHTML = '<input type="checkbox" value="' + esc(f.path) + '">' +
        '<span class="f-meta"><span class="f-name">' + esc(f.name) + '</span>' +
        '<span class="f-info">' + esc(f.size) + ' • ' + esc(f.items) + '</span></span>';
      box.appendChild(label);
    });
    box.querySelectorAll('input').forEach((cb) => cb.addEventListener('change', () => updateTransferButton()));
    $('transfer-msg').textContent = type === 'phone' ? t('tr_pick_phone')
      : (type === 'usb' ? t('tr_pick_usb') : t('tr_pick_computer'));
    updateTransferButton();
  } catch (e) {
    box.innerHTML = '<div class="alert danger">' + esc(t('toast_folders_failed', { msg: e.message })) + '</div>';
    $('transfer-msg').textContent = t('toast_folders_failed', { msg: e.message });
  } finally {
    $('btn-transfer-folders').disabled = false;
  }
}

function selectedTransferFolders() {
  return Array.from($('transfer-folders').querySelectorAll('input:checked')).map((cb) => cb.value);
}

function transferTargetSummary() {
  const type = transferTargetType();
  if (type === 'phone') return { type, path: '', view: $('dst-serial').value };
  if (type === 'computer') {
    const p = $('transfer-computer-path').value.trim();
    return { type, path: p, view: p ? p + '\\AutoRepairTransfer' : '' };
  }
  const p = $('transfer-usb-path').value;
  return { type, path: p, view: p ? p + 'AutoRepairTransfer' : '' };
}

function updateTransferButton() {
  if (!$('btn-transfer-start')) return;
  const tgt = transferTargetSummary();
  const srcVal = $('src-serial').value;
  const ready = devicesAll.some((d) => d.state === 'device' && d.id === srcVal);
  let targetOk = false;
  if (tgt.type === 'phone') targetOk = !!$('dst-serial').value && srcVal !== $('dst-serial').value;
  else targetOk = !!tgt.path;
  const ok = selectedTransferFolders().length > 0 && !!srcVal && ready && targetOk;
  $('btn-transfer-start').disabled = !ok;
}

function openTransfer() {
  const folders = selectedTransferFolders();
  const src = $('src-serial').value;
  const tgt = transferTargetSummary();
  if (!folders.length) { toast(t('tr_need_folder'), 'warn'); return; }
  if (!src) { toast(t('tr_need_src'), 'warn'); return; }
  if (tgt.type === 'phone' && (!tgt.view || src === tgt.view)) { toast(t('tr_same_devices'), 'warn'); return; }
  if (tgt.type === 'computer' && !tgt.path) { toast(t('tr_need_computer_path'), 'warn'); return; }
  if (tgt.type === 'usb' && !tgt.path) { toast(t('tr_need_usb'), 'warn'); return; }
  const mode = $('transfer-separate').checked ? 'separate' : 'same';
  const overwrite = $('transfer-overwrite').checked;
  $('transfer-summary').innerHTML = kvRows([
    [t('tr_from'), src],
    [t('tr_to'), tgt.view],
    [t('tr_folders_lbl'), folders.map((f) => f.split('/').pop()).join('، ')],
    [t('tr_dest_lbl'), mode === 'separate' ? t('tr_sep_target') : t('tr_same_target')],
    [t('tr_files_lbl'), overwrite ? t('tr_files_overwrite') : t('tr_files_keep')],
  ]);
  $('transfer-modal').hidden = false;
  $('confirm-transfer').disabled = false;
  $('confirm-transfer').focus();
}

function closeTransfer() { $('transfer-modal').hidden = true; }

async function confirmTransfer() {
  setLoading('confirm-transfer', true);
  const tgt = transferTargetSummary();
  const payload = {
    source: $('src-serial').value,
    destination: tgt.type === 'phone' ? tgt.path : '',
    target_type: tgt.type,
    target_path: tgt.type === 'phone' ? '' : tgt.path,
    folders: selectedTransferFolders(),
    mode: $('transfer-separate').checked ? 'separate' : 'same',
    overwrite: $('transfer-overwrite').checked,
    approved: true,
  };
  try {
    const r = await call('/api/transfer/start', { method: 'POST', body: JSON.stringify(payload) });
    closeTransfer();
    transferJobId = r.job_id;
    transferSample = { t: performance.now(), bytes: 0, done: 0 };
    $('transfer-result').hidden = true;
    $('transfer-progress-card').hidden = false;
    $('transfer-log').replaceChildren();
    $('transfer-bar').style.width = '0%';
    $('transfer-speed').textContent = '—';
    $('transfer-status-text').textContent = t('tr_preparing');
    $('transfer-counts').innerHTML = '';
    $('btn-transfer-cancel').disabled = false;
    $('btn-transfer-start').disabled = true;
    pollTransfer();
  } catch (e) {
    closeTransfer();
    $('transfer-result').hidden = false;
    $('transfer-result').className = 'alert danger';
    $('transfer-result').textContent = t('toast_error') + ': ' + e.message;
    toast(t('toast_error') + ': ' + e.message, 'danger');
  } finally {
    setLoading('confirm-transfer', false);
  }
}

function renderTransferJob(job) {
  const pct = job.total_files > 0 ? Math.min(100, Math.round((job.done_files / job.total_files) * 100)) : 0;
  $('transfer-bar').style.width = pct + '%';
  const now = performance.now();
  if (!transferSample || job.done_files < transferSample.done) {
    transferSample = { t: now, bytes: job.bytes_done || 0, done: job.done_files || 0 };
  }
  const dt = (now - transferSample.t) / 1000;
  if (dt >= 0.8) {
    const speed = Math.max(0, ((job.bytes_done || 0) - transferSample.bytes) / dt);
    $('transfer-speed').textContent = fmtBytes(speed) + '/s';
    transferSample = { t: now, bytes: job.bytes_done || 0, done: job.done_files || 0 };
  }
  let line = job.done_files + ' / ' + job.total_files + ' (' + pct + '%)';
  $('transfer-status-text').textContent = job.state === 'running' ? line : (job.current || line);
  $('transfer-counts').innerHTML =
    '<span class="count-chip">' + esc(job.done_files + ' / ' + job.total_files) + '</span>' +
    '<span class="count-chip">' + esc(fmtBytes(job.bytes_done) + ' / ' + fmtBytes(job.bytes_total)) + '</span>' +
    (job.skipped_files ? '<span class="count-chip">' + esc(t('tr_files_keep')) + ': ' + esc(job.skipped_files) + '</span>' : '') +
    (job.failed_files ? '<span class="count-chip">' + esc(t('toast_transfer_failed')) + ': ' + esc(job.failed_files) + '</span>' : '');
  const logBox = $('transfer-log');
  const logs = job.log || [];
  const nearBottom = logBox.scrollHeight - logBox.scrollTop - logBox.clientHeight < 40;
  logBox.innerHTML = logs.map((l) => '<div>' + esc(l.message) + '</div>').join('');
  if (nearBottom) logBox.scrollTop = logBox.scrollHeight;
}

function finishTransfer(job) {
  if (transferPoll) { clearTimeout(transferPoll); transferPoll = null; }
  $('btn-transfer-cancel').disabled = true;
  $('btn-transfer-start').disabled = false;
  const box = $('transfer-result');
  box.hidden = false;
  const s = job.summary || {};
  if (job.state === 'done') {
    box.className = 'alert ' + (s.failed_files ? 'warn' : 'ok');
    box.textContent = t('toast_transfer_done') + ': ' + (s.copied_files || 0) + ' (' + fmtBytes(s.copied_bytes || 0) + ')' +
      ((s.skipped_files || 0) ? ' • ' + t('tr_files_keep') + ': ' + s.skipped_files : '') +
      ((s.failed_files || 0) ? ' • ' + t('toast_transfer_failed') + ': ' + s.failed_files : '');
    toast(t('toast_transfer_done'), s.failed_files ? 'warn' : 'ok');
  } else if (job.state === 'cancelled') {
    box.className = 'alert warn';
    box.textContent = t('toast_transfer_cancelled') + ' (' + (s.copied_files || 0) + ')';
    toast(t('toast_transfer_cancelled'), 'warn');
  } else {
    box.className = 'alert danger';
    box.textContent = t('toast_transfer_failed') + ': ' + (job.error || t('toast_error'));
    toast(t('toast_transfer_failed'), 'danger');
  }
  if (s.errors && s.errors.length) box.textContent += ' — ' + s.errors.slice(0, 3).join(' | ');
  refreshActivity();
}

async function pollTransfer() {
  if (!transferJobId) return;
  try {
    const job = await call('/api/transfer/status/' + encodeURIComponent(transferJobId));
    renderTransferJob(job);
    if (job.state === 'done' || job.state === 'error' || job.state === 'cancelled') {
      finishTransfer(job);
      return;
    }
    transferPoll = setTimeout(pollTransfer, 600);
  } catch (e) {
    finishTransfer({ state: 'error', error: t('tr_poll_failed', { msg: e.message }), summary: {} });
  }
}

async function cancelTransfer() {
  if (!transferJobId) return;
  $('btn-transfer-cancel').disabled = true;
  try {
    const r = await call('/api/transfer/cancel/' + encodeURIComponent(transferJobId), { method: 'POST' });
    $('transfer-status-text').textContent = r.message || '…';
  } catch (e) {
    toast(t('toast_cancel_failed', { msg: e.message }), 'danger');
    $('btn-transfer-cancel').disabled = false;
  }
}

async function loadTransferHistory() {
  try {
    const data = await call('/api/history/query?event_type=transfer&limit=6');
    transferHistoryCache = data.items || [];
    renderTransferHistory();
  } catch { /* optional */ }
}

function summarizeTransferPayload(p) {
  const s = p.summary || {};
  const state = { done: t('st_success'), error: t('st_failed'), cancelled: t('st_cancelled') }[p.state] || p.state || '';
  const toward = p.target_type === 'computer' ? t('tr_type_computer')
    : (p.target_type === 'usb' ? t('tr_type_usb')
      : (p.destination ? p.destination : ''));
  return toward + ' • ' + state + ' • ' + (s.copied_files || 0) +
    ((s.skipped_files || 0) ? ' • ' + t('tr_files_keep') + ': ' + s.skipped_files : '') +
    ((s.failed_files || 0) ? ' • ' + t('toast_transfer_failed') + ': ' + s.failed_files : '');
}

function renderTransferHistory() {
  const empty = $('transfer-history-empty'), box = $('transfer-history');
  if (!empty || !box) return;
  empty.hidden = transferHistoryCache.length > 0;
  box.innerHTML = transferHistoryCache.map((ev) => {
    const st = ev.status || 'success';
    return '<div class="recent-item"><div class="r-main">' +
      '<span class="badge ' + statusClass(st) + '">' + esc(statusLabel(st)) + '</span>' +
      '<span class="r-text">' + esc((ev.device || '—') + ' — ' + summarizeTransferPayload(ev.payload || {})) + '</span>' +
      '</div><span class="r-time">' + esc(fmtTime(ev.created_at)) + '</span></div>';
  }).join('');
}

/* ---------- customer repair services ---------- */
let serviceCatalog = [];
let lastServiceResult = null;
const SERVICE_STATUS_LABEL = { ok: 'ss_ok', warn: 'ss_warn', unknown: 'ss_unknown', info: 'ss_info' };
const SERVICE_STATUS_CLASS = { ok: 'ok', warn: 'warn', unknown: 'danger', info: 'info' };

async function loadServiceCatalog() {
  try {
    const data = await call('/api/services');
    serviceCatalog = data.services || [];
    const grid = $('service-grid');
    grid.replaceChildren();
    serviceCatalog.forEach((s) => {
      const card = document.createElement('div');
      card.className = 'service-card';
      card.innerHTML = '<div class="s-name">' + esc(s.name) + '</div>' +
        '<div class="s-desc">' + esc(s.description || '') + '</div>' +
        '<button class="btn small" type="button">' + esc(t('btn_run')) + '</button>';
      card.querySelector('button').addEventListener('click', () => runServiceTest(s.id));
      grid.appendChild(card);
    });
  } catch (e) {
    $('service-grid').innerHTML = '<div class="alert danger">' + esc(t('toast_error')) + ': ' + esc(e.message) + '</div>';
  }
}

function updateServiceMessage() {
  const msg = $('service-device-msg');
  if (!msg) return;
  if (!selectedSerial) {
    msg.textContent = t('svc_choose_device');
    $('btn-hw-all').disabled = true;
  } else {
    msg.textContent = t('svc_selected', { id: selectedSerial });
    $('btn-hw-all').disabled = false;
  }
}

function renderServiceField(f) {
  return '<div class="kv-row"><span>' + esc(f.label) + '</span><span>' + esc(f.value) + '</span></div>';
}

function renderServiceSection(sec) {
  const labelKey = SERVICE_STATUS_LABEL[sec.status];
  const badge = labelKey ? t(labelKey) : (sec.status || '');
  const cls = SERVICE_STATUS_CLASS[sec.status] || '';
  let html = '<div class="service-section"><div class="service-section-head"><strong>' +
    esc(sec.name) + '</strong><span class="badge ' + cls + '">' + esc(badge) + '</span></div>';
  if (sec.summary) html += '<p class="service-note">' + esc(sec.summary) + '</p>';
  html += '<div class="kv">' + (sec.fields || []).map(renderServiceField).join('') + '</div></div>';
  return html;
}

async function runServiceTest(testId) {
  if (!selectedSerial) { toast(t('toast_select_device'), 'warn'); return; }
  $('service-progress').hidden = false;
  $('service-result').hidden = true;
  try {
    const r = await call('/api/service/test', {
      method: 'POST',
      body: JSON.stringify({ serial: selectedSerial, test: testId }),
    });
    lastServiceResult = r;
    renderServiceResult(r);
    refreshActivity();
  } catch (e) {
    $('service-result').hidden = false;
    $('service-result-title').textContent = t('toast_error');
    $('service-result-badge').textContent = '';
    $('service-result-badge').className = 'badge';
    $('service-result-summary').textContent = '';
    $('service-result-body').innerHTML = '<div class="alert danger">' + esc(e.message) + '</div>';
    toast(t('toast_service_failed', { msg: e.message }), 'danger');
  } finally {
    $('service-progress').hidden = true;
  }
}

function renderServiceResult(r) {
  $('service-result').hidden = false;
  $('service-result-title').textContent = r.name + ' — ' + r.serial;
  const badge = $('service-result-badge');
  const key = SERVICE_STATUS_LABEL[r.status];
  badge.textContent = key ? t(key) : (r.status || t('badge_readonly'));
  badge.className = 'badge ' + (SERVICE_STATUS_CLASS[r.status] || '');
  $('service-result-summary').textContent = r.summary || '';
  const sections = r.sections || [r];
  $('service-result-body').innerHTML = sections.map(renderServiceSection).join('');
  toast(t('toast_service_done'), r.status === 'warn' ? 'warn' : 'ok');
}

function printServiceResult() {
  if (!lastServiceResult) { toast(t('toast_print_first'), 'warn'); return; }
  if (!lastServiceResult.report_id) { toast(t('toast_print_old'), 'warn'); return; }
  const w = window.open('/api/service/report/' + encodeURIComponent(lastServiceResult.report_id), '_blank');
  if (!w) { toast(t('toast_print_blocked'), 'warn'); return; }
  w.focus();
}

async function openCustomerReport() {
  if (!lastReport) { toast(t('toast_customer_first_diag'), 'warn'); return; }
  if (!lastServiceResult) { toast(t('toast_customer_first_service'), 'warn'); return; }
  if (!lastServiceResult.report_id) { toast(t('toast_print_old'), 'warn'); return; }
  if (lastReport.serial !== lastServiceResult.serial) { toast(t('toast_customer_other_device'), 'warn'); return; }
  const w = window.open('about:blank', '_blank');
  if (!w) { toast(t('toast_customer_blocked'), 'warn'); return; }
  toast(t('toast_customer_creating'), '');
  try {
    const r = await call('/api/customer/report', {
      method: 'POST',
      body: JSON.stringify({
        serial: lastReport.serial,
        diagnosis: lastReport,
        service_report_id: lastServiceResult.report_id,
      }),
    });
    w.location.href = r.url;
    toast(t('toast_customer_done'), 'ok');
    refreshActivity();
  } catch (e) {
    try { w.close(); } catch { /* ignore */ }
    toast(t('toast_customer_failed', { msg: e.message }), 'danger');
  }
}

/* ---------- history ---------- */
let historyCache = { items: [], total: 0, limit: 12, offset: 0, has_more: false };
const EVENT_LABEL_KEYS = {
  device_discovery: 'ev_device_discovery', diagnosis: 'ev_diagnosis', ai_analysis: 'ev_ai_analysis',
  action: 'ev_action', ios_probe: 'ev_ios_probe', transfer: 'ev_transfer',
  frp_check: 'ev_frp_check', service_test: 'ev_service_test', customer_report: 'ev_customer_report',
};
const EVENT_STATUS_KEYS = { success: 'st_success', failed: 'st_failed', pending: 'st_pending', cancelled: 'st_cancelled' };

function eventLabel(type) { return i18nOr(EVENT_LABEL_KEYS[type] || type, type); }
function statusLabel(st) { return t(EVENT_STATUS_KEYS[st] || 'st_success'); }
function statusClass(st) {
  return { success: 'ok', failed: 'danger', pending: 'warn', cancelled: 'muted' }[st] || 'muted';
}

function summarizePayload(ev) {
  const p = ev.payload || {};
  if (ev.event_type === 'device_discovery') {
    if (p.adb_missing) return 'ADB';
    const n = (p.devices || []).length;
    return n + ' Android' + (p.all && p.all.length > n ? ' • ' + (p.all.length - n) + ' !' : '');
  }
  if (ev.event_type === 'diagnosis') {
    const b = (p.summary && p.summary.battery) || {};
    const s = (p.summary && p.summary.storage) || {};
    let level = b.level_percent;
    let used = s.used_percent;
    if (level === undefined && typeof p.battery === 'string') {
      const m = /^\s*level:\s*(\d+)/m.exec(p.battery);
      if (m) level = Number(m[1]);
    }
    if (used === undefined && typeof p.storage === 'string') {
      const m = /\s(\d+)%\s+\/data\S*/.exec(p.storage);
      if (m) used = Number(m[1]);
    }
    return (level !== undefined ? t('rs_battery') + ' ' + level + '%' : t('rs_battery') + ' —') +
      (used !== undefined ? ' • ' + t('rs_storage') + ' ' + used + '%' : '');
  }
  if (ev.event_type === 'ai_analysis') {
    return (p.provider || '') + (p.error ? ' • ' + p.error : '');
  }
  if (ev.event_type === 'action') return p.message || p.status || '';
  if (ev.event_type === 'transfer') return summarizeTransferPayload(p);
  if (ev.event_type === 'ios_probe') return p.message || '';
  if (ev.event_type === 'frp_check') {
    return (p.state === 'setup_wizard' ? t('frp_state_setup') : t('frp_state_ready')) +
      (p.in_setup_wizard ? '' : ' • ' + t('badge_readonly'));
  }
  if (ev.event_type === 'service_test') {
    const names = {
      full: 'فحص عتاد شامل', screen: 'فحص الشاشة', charging: 'فحص البطارية والشحن',
      sensors: 'فحص الحساسات', camera: 'فحص الكاميرا', audio: 'فحص الصوت',
      network: 'فحص الشبكة', fingerprint: 'فحص البصمة',
    };
    const st = { ok: 'ss_ok', warn: 'ss_warn', unknown: 'ss_unknown', info: 'ss_info' };
    return (names[p.test] || p.test || '') + ' • ' + (st[p.status] ? t(st[p.status]) : (p.status || ''));
  }
  if (ev.event_type === 'customer_report') {
    return (p.report_id || '') + (p.has_service ? ' • ' + t('ev_diagnosis') + ' + ' + t('ev_service_test') : ' • ' + t('ev_diagnosis'));
  }
  return JSON.stringify(p).slice(0, 120);
}

function fmtTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(currentLang === 'ar' ? 'ar-EG' : 'en-GB', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch { return iso; }
}

function historyParams(extra = {}) {
  const p = new URLSearchParams();
  const q = ($('history-search').value || '').trim();
  const et = $('history-filter').value || '';
  const st = $('history-status').value || '';
  const df = $('history-from').value || '';
  const dt = $('history-to').value || '';
  if (q) p.set('q', q);
  if (et) p.set('event_type', et);
  if (st) p.set('status', st);
  if (df) p.set('date_from', df);
  if (dt) p.set('date_to', dt);
  Object.entries(extra).forEach(([k, v]) => p.set(k, v));
  return p.toString();
}

async function loadHistory(reset) {
  if (reset) historyCache.offset = 0;
  try {
    const data = await call('/api/history/query?' + historyParams({
      limit: historyCache.limit, offset: historyCache.offset,
    }));
    historyCache = data;
    renderHistoryTable(data);
  } catch (e) {
    toast(t('toast_error') + ': ' + e.message, 'danger');
  }
}

function renderHistoryTable(data) {
  const body = $('history-body');
  const items = data.items || [];
  $('history-empty').hidden = items.length > 0;
  $('history-wrap').hidden = items.length === 0;
  $('history-pagination').hidden = items.length === 0;
  body.innerHTML = items.map((ev) => {
    const st = ev.status || 'success';
    return '<tr>' +
      '<td class="time">' + esc(fmtTime(ev.created_at)) + '</td>' +
      '<td>' + esc(eventLabel(ev.event_type)) + '</td>' +
      '<td class="device">' + esc(ev.device || '—') + '</td>' +
      '<td><span class="badge ' + statusClass(st) + '">' + esc(statusLabel(st)) + '</span></td>' +
      '<td class="payload-cell">' + esc(summarizePayload(ev)) +
      ' <button class="btn small ghost expand-btn" onclick="toggleHistoryDetail(this)">' + esc(t('hist_expand')) + '</button></td>' +
      '</tr>' +
      '<tr class="detail-row" hidden><td colspan="5"><div class="detail-body"><pre>' +
      esc(JSON.stringify(ev.payload, null, 2)) + '</pre></div></td></tr>';
  }).join('');
  const total = data.total || 0;
  const from = total ? data.offset + 1 : 0;
  const to = data.offset + items.length;
  $('history-info').textContent = t('hist_showing', { from, to, total }) +
    ' • ' + t('hist_page', { page: Math.floor(data.offset / data.limit) + 1, pages: Math.max(1, Math.ceil(total / data.limit)) });
  $('history-prev').disabled = data.offset <= 0;
  $('history-next').disabled = !data.has_more;
}

function toggleHistoryDetail(btn) {
  const row = btn.closest('tr');
  const detail = row && row.nextElementSibling;
  if (!detail) return;
  detail.hidden = !detail.hidden;
  btn.textContent = detail.hidden ? t('hist_expand') : t('hist_collapse');
}

function historyPage(dir) {
  historyCache.offset = Math.max(0, historyCache.offset + dir * historyCache.limit);
  loadHistory(false);
}

function clearHistoryFilters() {
  $('history-search').value = '';
  $('history-filter').value = '';
  $('history-status').value = '';
  $('history-from').value = '';
  $('history-to').value = '';
  loadHistory(true);
}

function exportHistory() {
  const url = '/api/history/export?' + historyParams();
  const a = document.createElement('a');
  a.href = url;
  a.download = 'autorepair-history.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast(t('hist_export_started'), 'ok');
}

/* ---------- global bindings / init ---------- */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeReboot();
    closeTransfer();
    closeSettings();
    closeNotifications();
  }
});
document.addEventListener('click', (e) => {
  const wrap = e.target.closest ? e.target.closest('.notif-wrap') : null;
  if (!wrap) closeNotifications();
});

function bindStaticEvents() {
  $('confirm-modal').addEventListener('click', (e) => { if (e.target === $('confirm-modal')) closeReboot(); });
  $('transfer-modal').addEventListener('click', (e) => { if (e.target === $('transfer-modal')) closeTransfer(); });
  $('settings-modal').addEventListener('click', (e) => { if (e.target === $('settings-modal')) closeSettings(); });
  $('settings-close').addEventListener('click', closeSettings);
  $('btn-settings').addEventListener('click', openSettings);
  $('btn-notifications').addEventListener('click', toggleNotifications);
  $('lang-select').addEventListener('change', (e) => applyLang(e.target.value));
  $('src-serial').addEventListener('change', () => { updateTransferDirection(); updateTransferButton(); });
  $('dst-serial').addEventListener('change', () => { updateTransferDirection(); updateTransferButton(); });
  $('history-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadHistory(true); });
  ['history-filter', 'history-status', 'history-from', 'history-to'].forEach((id) =>
    $(id).addEventListener('change', () => loadHistory(true)));
}

function init() {
  let savedLang = 'ar';
  try { savedLang = localStorage.getItem('autorepair_lang') || 'ar'; } catch { /* ignore */ }
  $('lang-select').value = savedLang;
  bindStaticEvents();
  injectIcons(document);
  applyLang(savedLang);
  loadStatus();
  loadSafety();
  loadTransferHistory();
  loadStats();
  loadDashboardRecent();
  loadNotifications();
  loadTransferTargets();
  const initial = (location.hash || '').replace('#', '') || 'dashboard';
  showView(initial);
  scanDevices(true);
  setInterval(loadStatus, 30000);
}

init();
