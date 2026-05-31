## Goal

1. Sub-categorize past papers by exam type (BOT / MID / EOT for all classes, plus UNEB and MOCK for candidate classes P7, S4, S6). Applies to upload, edit, and library filtering. Fully responsive.
2. Let admins manage resource types and the filter options bound to each (e.g. add/edit/remove past-paper exam categories or terms) from the Admin Dashboard.

---

## 1. Database

New migration:

- `resources.paper_category TEXT` (nullable) — stores values like `bot`, `mid`, `eot`, `uneb`, `mock`. Only populated when `resource_type = 'past_papers'`. Indexed.
- New table `resource_type_filters`:
  - `resource_type TEXT` (FK-like, matches a resource type id)
  - `filter_key TEXT` (e.g. `paper_category`)
  - `option_id TEXT`, `option_name TEXT`, `display_order INT`
  - `applies_to_classes TEXT[]` (NULL = all classes; otherwise list like `{primary_seven,senior_four,senior_six}`)
  - Standard RLS: public SELECT; admin-only INSERT/UPDATE/DELETE via `has_role`.
- Seed with the 5 past-paper categories (UNEB/MOCK restricted to candidate classes; BOT/MID/EOT for all).
- Optional `resource_types` table (id, name, display_order, active) so admins can add/rename/disable types. Backwards-compatible with the existing enum (we keep enum as superset; UI reads from table when present, falls back to constants).

GRANTs + RLS included in the migration.

## 2. Upload / Edit form (`UploadForm.tsx`)

- When `resource_type === 'past_papers'`, show a new **Paper Category** select beneath the type.
- Options sourced from `resource_type_filters` filtered by `applies_to_classes` overlap with the selected class(es).
  - Non-candidate classes → BOT, MID, EOT.
  - Candidate classes (P7, S4, S6) → UNEB, MOCK, BOT, MID, EOT.
- Required when past papers selected; persisted to `resources.paper_category`.
- Edit mode pre-fills existing value.
- Responsive: same grid pattern already used in the form (full-width on mobile, inline on desktop).

## 3. Library filtering

- `ResourceTypeSelection` unchanged.
- After choosing Past Papers (and before/with term), insert a **Paper Category** chip row (horizontal scroll on mobile, inline on desktop). Counts per category fetched from `resources` with the current class filter.
- `ResourceList` query: when `selectedResourceType === 'past_papers'` and a paper category is chosen, add `.eq('paper_category', value)`.
- Candidate-only categories hidden when the class is not P7/S4/S6.

## 4. Admin Dashboard — Resource Types Manager

New tab/section `ResourceTypesManager.tsx` under `src/components/admin/` mounted in `AdminDashboard.tsx`:

- List of resource types with inline edit (name, active toggle, order).
- Expand a row to manage its filters: add/edit/delete options, set display order, and choose which classes the option applies to (multi-select; empty = all).
- Live updates via Supabase; toasts on success/error.
- Admin-only (guarded by `has_role('admin')`).

## 5. Frontend wiring

- New hook `useResourceTypeFilters(resourceType, classLevels)` → returns active options.
- `RESOURCE_TYPES` constant stays as fallback; UI prefers DB values when admin has customized them.

## Technical notes

```text
resources
  + paper_category text (nullable, indexed)

resource_type_filters
  resource_type | filter_key | option_id | option_name | display_order | applies_to_classes[]
```

Filtering query example:
```ts
let q = supabase.from('resources').select('*').eq('resource_type','past_papers');
if (paperCategory) q = q.eq('paper_category', paperCategory);
```

No breaking changes to existing rows (paper_category nullable; existing past papers simply show as "Uncategorized" until edited).
