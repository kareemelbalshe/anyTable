export interface TableMessages {
  searchPlaceholder: string;
  noRecordsTitle: string;
  noRecordsDescription: string;
  errorTitle: string;
  errorDescription: string;
  retry: string;
  showing: string;
  to: string;
  of: string;
  results: string;
  page: string;
  rowsPerPage: string;
  actions: string;
  export: string;
  exportCsv: string;
  exportJson: string;
  exportSuccess: string;
  exporting: string;
  exportAll: string;
  exportCurrentPage: string;
  exportSelected: string;
  selectAll: string;
  selectRow: string;
  prevPage: string;
  nextPage: string;
  confirmTitle: string;
  confirmButton: string;
  cancelButton: string;
  addRecord: string;
  clearSearch: string;
  loading: string;
  columns: string;
  resetColumns: string;
  filters: string;
  clearFilters: string;
  filterPlaceholder: string;
  filterAll: string;
  filterTrue: string;
  filterFalse: string;
  expandRow: string;
  collapseRow: string;
  selectedCount: string;
  clearSelection: string;
  summaryTotal: string;
  summarySum: string;
  summaryAvg: string;
  summaryMin: string;
  summaryMax: string;
  summaryCount: string;
  editCellHint: string;
  saving: string;
  dragToReorder: string;
  doubleClickToAutoFit: string;
  multiSortHint: string;
  sortByLabel: string;
  resetLayout: string;
  cardView: string;
  tableView: string;
  savedViews: string;
  allRecordsView: string;
  saveCurrentView: string;
  viewNamePlaceholder: string;
  save: string;
  deleteView: string;
  loadingMore: string;
  loadMore: string;
  allRecordsLoaded: string;
  groupCountItems: string;
  uncategorized: string;
  expandGroup: string;
  collapseGroup: string;
  exportExcel: string;
  print: string;
  copied: string;
  undo: string;
  redo: string;
  printedAt: string;
  invalidValue: string;
  updateRejected: string;
  saveFailed: string;
  sortAscending: string;
  sortDescending: string;
}

export const enMessages: TableMessages = {
  searchPlaceholder: "Search records...",
  noRecordsTitle: "No records found",
  noRecordsDescription: "Try adjusting your search query or clear active filters.",
  errorTitle: "Unable to load data",
  errorDescription: "An unexpected error occurred while fetching the records.",
  retry: "Retry Request",
  showing: "Showing",
  to: "to",
  of: "of",
  results: "results",
  page: "Page",
  rowsPerPage: "Rows / page",
  actions: "Actions",
  export: "Export",
  exportCsv: "Export CSV",
  exportJson: "Export JSON",
  exportSuccess: "Export completed successfully",
  exporting: "Exporting...",
  exportAll: "Export All Filtered",
  exportCurrentPage: "Export Current Page",
  exportSelected: "Export Selected Rows",
  selectAll: "Select all rows",
  selectRow: "Select row",
  prevPage: "Previous page",
  nextPage: "Next page",
  confirmTitle: "Are you sure?",
  confirmButton: "Confirm",
  cancelButton: "Cancel",
  addRecord: "Add",
  clearSearch: "Clear search",
  loading: "Loading...",
  columns: "Columns",
  resetColumns: "Reset Columns",
  filters: "Filters",
  clearFilters: "Clear Filters",
  filterPlaceholder: "Filter...",
  filterAll: "All",
  filterTrue: "Yes",
  filterFalse: "No",
  expandRow: "Expand row",
  collapseRow: "Collapse row",
  selectedCount: "selected",
  clearSelection: "Clear selection",
  summaryTotal: "Summary",
  summarySum: "Sum",
  summaryAvg: "Avg",
  summaryMin: "Min",
  summaryMax: "Max",
  summaryCount: "Count",
  editCellHint: "Double-click to edit",
  saving: "Saving...",
  dragToReorder: "Drag to reorder column",
  doubleClickToAutoFit: "Drag to resize • Double-click to auto-fit",
  multiSortHint: "Click to sort • Shift+Click for multi-sort",
  sortByLabel: "Sort by",
  resetLayout: "Reset Layout",
  cardView: "Cards",
  tableView: "Table",
  savedViews: "Views",
  allRecordsView: "All",
  saveCurrentView: "Save View",
  viewNamePlaceholder: "View name...",
  save: "Save",
  deleteView: "Delete view",
  loadingMore: "Loading more...",
  loadMore: "Load More",
  allRecordsLoaded: "All records loaded",
  groupCountItems: "items",
  uncategorized: "Uncategorized",
  expandGroup: "Expand group",
  collapseGroup: "Collapse group",
  exportExcel: "Export Excel (.xls)",
  print: "Print",
  copied: "Copied",
  undo: "Undo",
  redo: "Redo",
  printedAt: "Printed on",
  invalidValue: "Invalid value",
  updateRejected: "Update rejected",
  saveFailed: "Failed to save",
  sortAscending: "Ascending",
  sortDescending: "Descending",
};

export const arMessages: TableMessages = {
  searchPlaceholder: "بحث في السجلات...",
  noRecordsTitle: "لا توجد سجلات",
  noRecordsDescription: "جرّب تغيير عبارة البحث أو إعادة تعيين الفلاتر.",
  errorTitle: "تعذر تحميل بيانات الجدول",
  errorDescription: "حدث خطأ غير متوقع أثناء جلب السجلات من الخادم.",
  retry: "إعادة المحاولة",
  showing: "عرض",
  to: "إلى",
  of: "من إجمالي",
  results: "سجل",
  page: "صفحة",
  rowsPerPage: "سجل لكل صفحة",
  actions: "الإجراءات",
  export: "تصدير",
  exportCsv: "تصدير CSV (Excel)",
  exportJson: "تصدير JSON",
  exportSuccess: "تم تصدير البيانات بنجاح",
  exporting: "جاري التصدير...",
  exportAll: "تصدير كل السجلات (المفلترة)",
  exportCurrentPage: "تصدير الصفحة الحالية فقط",
  exportSelected: "تصدير السجلات المحددة",
  selectAll: "تحديد جميع الصفوف",
  selectRow: "تحديد الصف",
  prevPage: "الصفحة السابقة",
  nextPage: "الصفحة التالية",
  confirmTitle: "هل أنت متأكد؟",
  confirmButton: "تأكيد",
  cancelButton: "إلغاء",
  addRecord: "إضافة",
  clearSearch: "مسح البحث",
  loading: "جاري التحميل...",
  columns: "الأعمدة",
  resetColumns: "إعادة تعيين الأعمدة",
  filters: "الفلاتر",
  clearFilters: "مسح الفلاتر",
  filterPlaceholder: "تصفية...",
  filterAll: "الكل",
  filterTrue: "نعم",
  filterFalse: "لا",
  expandRow: "توسيع الصف",
  collapseRow: "طي الصف",
  selectedCount: "محدد",
  clearSelection: "إلغاء التحديد",
  summaryTotal: "الإجمالي",
  summarySum: "المجموع",
  summaryAvg: "المتوسط",
  summaryMin: "الأدنى",
  summaryMax: "الأعلى",
  summaryCount: "العدد",
  editCellHint: "انقر مرتين للتعديل",
  saving: "جاري الحفظ...",
  dragToReorder: "اسحب لإعادة ترتيب العمود",
  doubleClickToAutoFit: "اسحب لتغيير العرض • نقر مزدوج للضبط التلقائي",
  multiSortHint: "انقر للفرز • Shift+نقر للفرز المتعدد",
  sortByLabel: "ترتيب حسب",
  resetLayout: "إعادة تعيين التخطيط",
  cardView: "بطاقات",
  tableView: "جدول",
  savedViews: "العروض",
  allRecordsView: "الكل",
  saveCurrentView: "حفظ العرض",
  viewNamePlaceholder: "اسم العرض...",
  save: "حفظ",
  deleteView: "حذف العرض",
  loadingMore: "جاري تحميل المزيد...",
  loadMore: "تحميل المزيد",
  allRecordsLoaded: "تم تحميل جميع السجلات",
  groupCountItems: "عنصر",
  uncategorized: "غير مصنف",
  expandGroup: "فتح المجموعة",
  collapseGroup: "طي المجموعة",
  exportExcel: "تصدير Excel (.xls)",
  print: "طباعة",
  copied: "تم النسخ",
  undo: "تراجع",
  redo: "إعادة",
  printedAt: "تاريخ الطباعة",
  invalidValue: "قيمة غير صالحة",
  updateRejected: "تم رفض التحديث",
  saveFailed: "تعذر الحفظ",
  sortAscending: "تصاعدي",
  sortDescending: "تنازلي",
};

export function resolveMessages(
  locale: string = "en",
  customMessages?: Partial<TableMessages>
): TableMessages {
  const isArabic = locale.toLowerCase().startsWith("ar");
  const base = isArabic ? arMessages : enMessages;

  if (!customMessages) return base;
  return { ...base, ...customMessages };
}
