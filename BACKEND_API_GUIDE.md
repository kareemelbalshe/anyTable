# 🤝 دليل عقد الـ API بين الفرونت والباك اند (AnyTable Backend API Contract Guide)

> **هذا الملف مكتوب ليكون مرجعاً شفافاً وعملياً يرسله مطور الـ Frontend مباشرةً لمطور الـ Backend** حتى ترجع الـ API البيانات بالشكل المثالي وتعمل كل ميزات **AnyTable** بأقصى سرعة وبدون أي تعديلات إضافية!

---

## 1. العقد القياسي السريع (1-Minute Copy-Paste Contract)

### 📥 أ) Parameters التي يرسلها AnyTable تلقائياً إلى `api.fetcher(params, signal)`

| Parameter | Type | Default / Example | متى يُرسل؟ |
| :--- | :--- | :--- | :--- |
| `page` | `number` | `1`, `2`, `3` | دائماً (الترقيم الكلاسيكي والتمرير اللانهائي) |
| `limit` (و `pageSize`) | `number` | `10`, `25`, `50` | دائماً (عدد السجلات في الصفحة/الدفعة) |
| `cursor` | `string \| number` | `"cur_25"` | عند تفعيل `infiniteScroll` وإرجاع الباك `nextCursor` |
| `search` (و `q`) | `string` | `"ahmed"` | عند الكتابة في شريط البحث العام (مع debounce 350ms) |
| `sortBy` | `string` | `"totalAmount"` | عند تفعيل الفرز (العمود الأساسي للتوافق العكسي) |
| `sortOrder` | `"asc" \| "desc"` | `"desc"` | اتجاه فرز العمود الأساسي |
| `sorts` | `Array<{ key: string; order: "asc" \| "desc" }>` | `[{ key: "status", order: "asc" }, { key: "totalAmount", order: "desc" }]` | عند الفرز المفرد أو المتعدد (`Shift + Click`) |
| `filters` | `Record<string, any>` | `{ status: "Paid", totalAmount: ">=50000" }` | عند تفعيل `columnFilters` أو تطبيق `Saved View` |
| `all` | `boolean` | `true` | عند الضغط على **تصدير الكل (CSV / Excel .xls / JSON)** أو **Print** مع `fetchAllRows: true` |

> [!TIP]
> **إلغاء الطلبات القديمة تلقائياً (`AbortSignal`)**: يمرر AnyTable دائماً معامل `signal` كـ parameter ثاني في `api.fetcher(params, signal)`. مرّره مباشرةً إلى `fetch(url, { signal })` أو `axios.get(url, { signal })` لمنع تداخل نتائج البحث السريع.

### 📤 ب) شكل الـ JSON المثالي المطلوب من الباك اند (Standard Response Shape)

```json
{
  "data": [
    {
      "id": "ord_101",
      "orderNumber": "ORD-9801",
      "customer": { "name": "Kareem Elbalshe", "email": "kareem@example.com" },
      "totalAmount": 68500,
      "status": "Paid",
      "createdAt": "2026-12-20T10:30:00Z"
    }
  ],
  "meta": {
    "total": 1240,
    "page": 1,
    "pageSize": 25,
    "totalPages": 50,
    "nextCursor": "cur_25",
    "hasNextPage": true
  }
}
```

---

## 2. دليل ربط كل ميزة في AnyTable مع الباك اند

| الميزة | ماذا تطلب من مطور الـ Backend؟ | مثال Endpoint / Payload |
| :--- | :--- | :--- |
| **البحث العام (`search`)** | بحث غير حساس لحالة الأحرف (case-insensitive) في الحقول الأساسية (الاسم، الإيميل، الرقم...) | `GET /api/orders?q=ahmed&page=1&limit=10` |
| **فلاتر الأعمدة (`columnFilters`)** | استقبال كائن `filters` ودعم المطابقة النصية، القيم المحددة (`status=Paid`)، **والمقارنات الحسابية** (`>=`, `<=`, `>`, `<`, `=`) للأرقام والتواريخ | `filters[status]=Paid&filters[totalAmount]=>=50000` |
| **الفرز المتعدد (`sorting.multi`)** | تطبيق مصفوفة `sorts` بالترتيب (أول عنصر = أولوية 1، ثاني عنصر = أولوية 2) مع Whitelist للحقول المسموح بفرزها أمنياً | `sorts=[{"key":"status","order":"asc"},{"key":"totalAmount","order":"desc"}]` |
| **التمرير اللانهائي (`infiniteScroll` / Cursor)** | إرجاع `nextCursor` (أو `null` عند نهاية البيانات) و`hasNextPage: boolean` مع دعم استقبال `cursor` | `GET /api/orders?limit=25&cursor=cur_25` |
| **تصدير كامل (CSV / Excel `.xls` / JSON) والطباعة (`Print`)** | إما دعم `all=true` لإرجاع كل الصفوف المفلترة، أو توفير Endpoint تصدير Stream/Blob وربطه بـ `exportable.onExport` | `GET /api/orders?all=true&q=...&filters=...` |
| **التعديل المباشر + Undo / Redo (`onCellEdit`)** | توفير Endpoint لتحديث حقل واحد أو أكثر وإرجاع السجل المحدّث أو `400/422` مع رسالة الخطأ (لأن Undo/Redo يستدعي نفس الـ Endpoint تلقائياً!) | `PATCH /api/orders/:id` Body: `{ "totalAmount": 72000 }` |
| **الإجراءات الجماعية (`bulkActions`)** | توفير Endpoint يقبل مصفوفة `ids` مع الإجراء المطلوب | `POST /api/orders/bulk` Body: `{ "ids": ["1","2"], "action": "prioritize" }` |
| **تجميع الصفوف (`groupBy`)** | يعمل فوراً Client-side على البيانات المحمّلة؛ وللمجموعات الضخمة جداً أضف Endpoint إحصائيات فرعية عند الحاجة | `GET /api/orders?groupBy=status` (اختياري) |
| **العروض المحفوظة (`savedViews`)** | افتراضياً تُحفظ في `localStorage`؛ لمشاركتها بين أجهزة المستخدم خزّن `view.state` كـ JSON في جدول `user_table_views` | `POST /api/table-views` Body: `{ "tableKey": "orders", "name": "VIP", "state": {...} }` |
| **البيانات الشجرية (`treeData`)** | إما إرجاع `children: []` مدمجة داخل كل عقدة (Eager)، أو إرجاع `hasChildren: true` مع Endpoint يجلب أبناء العقدة (Lazy `onLoadChildren`) | `GET /api/departments/:id/children` |

---

## 3. أمثلة جاهزة لمطور الـ Backend (Reference Implementations)

### 🟢 أ) Node.js (Express + Prisma)

```ts
import express from "express";
import { prisma } from "./prisma";

const router = express.Router();
const ALLOWED_SORT_FIELDS = new Set(["createdAt", "totalAmount", "status", "orderNumber"]);

function parseNumericOp(raw: string) {
  const m = String(raw).trim().match(/^(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return undefined;
  const val = Number(m[2]);
  const map: Record<string, any> = {
    ">=": { gte: val },
    "<=": { lte: val },
    ">": { gt: val },
    "<": { lt: val },
    "=": { equals: val },
  };
  return map[m[1]];
}

router.get("/api/orders", async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(500, Math.max(1, Number(req.query.limit || 20)));
  const isExportAll = req.query.all === "true";
  const cursor = req.query.cursor ? String(req.query.cursor) : undefined;
  const search = req.query.q ? String(req.query.q).trim() : "";

  const where: any = {};

  if (search) {
    where.OR = [
      { orderNumber: { contains: search, mode: "insensitive" } },
      { customerName: { contains: search, mode: "insensitive" } },
    ];
  }

  // Per-column filters
  const filters =
    typeof req.query.filters === "string"
      ? JSON.parse(req.query.filters)
      : (req.query.filters as Record<string, any>) || {};

  if (filters.status) where.status = filters.status;
  if (filters.totalAmount) {
    const numFilter = parseNumericOp(filters.totalAmount);
    if (numFilter) where.totalAmount = numFilter;
  }

  // Multi-column sorting (whitelisted)
  const rawSorts =
    typeof req.query.sorts === "string"
      ? JSON.parse(req.query.sorts)
      : Array.isArray(req.query.sorts)
      ? req.query.sorts
      : req.query.sortBy
      ? [{ key: req.query.sortBy, order: req.query.sortOrder || "asc" }]
      : [{ key: "createdAt", order: "desc" }];

  const orderBy = rawSorts
    .filter((s: any) => ALLOWED_SORT_FIELDS.has(s.key))
    .map((s: any) => ({ [s.key]: s.order === "desc" ? "desc" : "asc" }));

  const total = await prisma.order.count({ where });

  const rows = await prisma.order.findMany({
    where,
    orderBy: orderBy.length ? orderBy : [{ createdAt: "desc" }],
    ...(isExportAll
      ? {}
      : cursor
      ? { cursor: { id: cursor }, skip: 1, take: limit + 1 }
      : { skip: (page - 1) * limit, take: limit }),
  });

  const hasNextPage = isExportAll
    ? false
    : cursor
    ? rows.length > limit
    : page * limit < total;
  const data = cursor && rows.length > limit ? rows.slice(0, limit) : rows;
  const nextCursor = hasNextPage && data.length ? data[data.length - 1].id : null;

  res.json({
    data,
    meta: {
      total,
      page,
      pageSize: isExportAll ? data.length : limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      nextCursor,
      hasNextPage,
    },
  });
});

// Inline Cell Edit + Undo/Redo endpoint
router.patch("/api/orders/:id", async (req, res) => {
  const updated = await prisma.order.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json(updated);
});
```

### 🟣 ب) NestJS / DTO Quick Shape
```ts
export class TableQueryDto {
  page?: number = 1;
  limit?: number = 20;
  cursor?: string;
  q?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  sorts?: string;   // JSON string: [{"key":"status","order":"asc"}]
  filters?: string; // JSON string: {"status":"Paid","totalAmount":">=50000"}
  all?: string;     // "true" for full filtered export / print
}
```

### 🔴 ج) Laravel (PHP)
```php
public function index(Request $request) {
    $query = Order::query();

    if ($q = $request->query('q')) {
        $query->where(fn($w) => $w->where('order_number', 'like', "%$q%")
                                  ->orWhere('customer_name', 'like', "%$q%"));
    }

    $filters = is_string($request->query('filters'))
        ? json_decode($request->query('filters'), true)
        : ($request->query('filters') ?? []);

    if (!empty($filters['status'])) {
        $query->where('status', $filters['status']);
    }

    $sorts = json_decode($request->query('sorts', '[]'), true) ?: [];
    $allowed = ['created_at', 'total_amount', 'status'];
    foreach ($sorts as $s) {
        if (in_array($s['key'], $allowed, true)) {
            $query->orderBy($s['key'], $s['order'] === 'desc' ? 'desc' : 'asc');
        }
    }

    $perPage = (int) $request->query('limit', 20);
    $paginator = $query->paginate($perPage);

    return response()->json([
        'data' => $paginator->items(),
        'meta' => [
            'total' => $paginator->total(),
            'page' => $paginator->currentPage(),
            'pageSize' => $paginator->perPage(),
            'totalPages' => $paginator->lastPage(),
            'hasNextPage' => $paginator->hasMorePages(),
        ],
    ]);
}
```

### 🔵 د) ASP.NET Core (C#)
```csharp
public record TableResponse<T>(IEnumerable<T> Data, TableMeta Meta);
public record TableMeta(int Total, int Page, int PageSize, int TotalPages, string? NextCursor, bool HasNextPage);
```

---

## 4. كيف تربط API موجود بالفعل بدون تعديل الباك اند؟ (Legacy API Adapter)

إذا كان الباك اند جاهزاً بالفعل بأسماء مختلفـة، لا تحتاج لتعديله! استخدم `paramNames` + `response` + `transformResponse`:

```tsx
<AnyTable
  api={{
    fetcher: async (params, signal) => {
      const res = await axios.get("/legacy/orders", { params, signal });
      return res.data;
    },
    // 1. إعادة تسمية الـ Query Params المرسلة للباك
    paramNames: {
      pageParam: "page_num",
      pageSizeParam: "per_page",
      cursorParam: "after",
      searchParam: "keyword",
      sortByParam: "order_by",
      sortOrderParam: "direction",
      sortsParam: "multi_sort",
      filtersParam: "where",
    },
    // 2. المستوى الثاني: خريطة قراءة الـ Response (Dot-Notation)
    response: {
      dataPath: "payload.records",
      totalPath: "payload.paging.total_count",
      pagePath: "payload.paging.current",
      nextCursorPath: "payload.paging.next_token",
      hasNextPagePath: "payload.paging.more",
    },
    // 3. أو المستوى الثالث: تحكم كامل (يُفضَّل للـ GraphQL أو الصيغ المعقدة)
    transformResponse: (raw) => ({
      data: raw.edges.map((e: any) => e.node),
      meta: {
        total: raw.totalCount,
        page: 1,
        pageSize: 20,
        nextCursor: raw.pageInfo.endCursor,
        hasNextPage: raw.pageInfo.hasNextPage,
      },
    }),
  }}
  // منع الطلب التلقائي عند التحميل (مثلاً حتى يختار المستخدم فلتر)
  // immediate: false
/>
```

---

## 5. اربط فقط ما تفعّله (Pay Only For Features You Enable)

إذا اخترت ميزات محددة عبر `featurePreset` أو `features={{ ... }}`، فلا تحتاج من مطور الـ Backend تنفيذ إلا الـ Parameters والـ Endpoints الخاصة بالميزات المفعّلة فقط:

| `featurePreset` أو الميزة | ما المطلوب من الـ Backend؟ | ما غير مطلوب تماماً (اختياري) |
| :--- | :--- | :--- |
| **`bare` / `minimal`** | فقط `GET /api/resource` يرجع `{ data: [...] }` | لا `page`/`limit`، لا `q`، لا `sorts`، لا `filters`، لا `PATCH` |
| **`basic`** | `page`, `limit`, `sortBy`, `sortOrder` + `meta.total` | لا `q`، لا `sorts[]`، لا `filters`، لا `cursor`، لا `all=true` |
| **`standard`** *(الافتراضي)* | `page`, `limit`, `q`, `sortBy`, `sortOrder` (`sorts[]` اختياري) | لا `filters`، لا `cursor`، لا `all=true`، لا `POST /bulk` |
| **`crud`** | نفس `standard` + `filters` + `PATCH /:id` / `POST /bulk` (لو مفعّلين) | لا `cursor`، لا `/children` |
| **`analytics`** | نفس `standard` + `filters` + `sorts[]` + `all=true` (للتصدير والطباعة) | لا `PATCH /:id`، لا `POST /bulk`، لا `cursor` |
| **`enterprise`** | كل ما سبق حسب ما تفعّله فعلياً في `features` | لا `/children` إلا لو `treeData` مفعّل، ولا `cursor` إلا لو `infiniteScroll` مفعّل |

---

## 6. ✅ قائمة مراجعة سريعة تقولها لمطور الـ Backend قبل البدء

- [ ] رجّع الاستجابة دائماً داخل `{ data: [...], meta: { total, page, pageSize, totalPages, nextCursor, hasNextPage } }`.
- [ ] ادعم `q` للبحث، و`filters` كـ JSON لفلترة الأعمدة (بما فيها `>=`, `<=`, `>`, `<`, `=` للأرقام).
- [ ] ادعم `sorts` (مصفوفة `{ key, order }`) للفرز المتعدد مع Whitelist للحقول المسموح بفرزها.
- [ ] لو الجدول فيه `infiniteScroll`، رجّع `nextCursor` (أو `null` في النهاية) و`hasNextPage`.
- [ ] لو الجدول فيه تصدير كامل أو طباعة، ادعم `all=true` أو جهّز Stream Endpoint.
- [ ] لو الجدول فيه `onCellEdit` أو `Undo/Redo`، جهّز `PATCH /:id` يرجّع رسالة خطأ واضحة عند رفض التعديل.
- [ ] لو الجدول فيه `bulkActions`، جهّز `POST /bulk` يستقبل `{ ids: [...], action: "..." }`.
- [ ] فعّل CORS headers المناسبة لو الفرونت والباك على دومين مختلف.
