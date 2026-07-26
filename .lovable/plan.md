## Library Resource Upgrade — Attachments, Source Attribution, Related Resources

Adds three scalable capabilities to the library upload/edit/view flow while preserving all existing behavior (filters, permissions, RLS, R2 storage, level isolation).

### 1. Database (single migration)

Two new tables — designed to be extensible so future attachment/relationship types don't require schema changes.

**`resource_attachments`** — polymorphic child files bound to a parent resource.
- `parent_resource_id` (fk → resources.id, on delete cascade with app-level opt-out — see delete flow)
- `attachment_type` TEXT (initial: `marking_guide`; future: `answer_sheet`, `audio`, `video`, `practical_file`, …)
- `title`, `file_path` (R2 key in `library-resources`), `file_size`, `mime_type`, `sort_order`
- Standard `id`, `created_at`, `updated_at`, `uploader_id`
- **GRANTs**: `authenticated` (CRUD), `service_role` (ALL), `anon` (SELECT — so public resource pages can list attachments)
- **RLS**:
  - SELECT: anyone can read attachments whose parent is an approved resource; owner + admin always
  - INSERT/UPDATE/DELETE: `uploader_id = auth.uid()` OR admin, and the user must own the parent resource

**`resource_relations`** — directed links between two resources (Related Resources).
- `from_resource_id`, `to_resource_id`, `relation_type` TEXT default `related` (future: `next`, `previous`, `teacher_guide`, `student_book`, …)
- `created_by` uuid, `created_at`
- UNIQUE (`from_resource_id`, `to_resource_id`, `relation_type`)
- **GRANTs** + **RLS**:
  - SELECT: anyone (relations only expose ids; joining resources are still RLS-gated)
  - INSERT/DELETE: `created_by = auth.uid()` AND user owns `from_resource_id`

**`resources`** table — extend with source attribution (no new table needed; scales via type + free-text name):
- `source_type` TEXT nullable — one of `exam_board`, `school`, `author_publisher`, `individual_teacher`, `organization`, `other`
- `source_name` TEXT nullable — display label ("UNEB", "St. Mary's College Kisubi", "John Doe")
- `source_ref_id` UUID nullable — optional pointer to `exam_boards.id` or `schools.id` when the user picks an existing entity

### 2. Upload form (`src/components/library/UploadForm.tsx`)

Add three collapsible sections after the current fields:

- **Source (optional)**: `source_type` Select + conditional second control:
  - `exam_board` → Select from `exam_boards` (approved)
  - `school` → Select from `schools` (approved)
  - others → free-text input
- **Attach Resource (optional)**: repeatable rows — type Select (only `Marking Guide` for now, structure ready for more) + file input. Upload each file to R2 under `attachments/{resourceId}/…` then insert `resource_attachments` rows.
- **Related Resources (optional)**: async search combobox over the current user's own resources (`resources` where `uploaded_by_user_id = auth.uid()`), multi-select chips. Persist to `resource_relations`.

### 3. Edit flow

Reuse the same three sections in the existing edit dialog:
- Attachments: list current rows with edit/replace/delete; add new rows.
- Related: add/remove chips.
- Source: editable dropdown + field.

### 4. Delete flow

When deleting a resource that has attachments, show a confirm dialog:
> "This resource has N attached file(s). Delete attachments too?" — [Delete all] / [Keep attachments] / [Cancel]

- "Delete all": remove R2 files, then delete rows (cascade handles it).
- "Keep attachments": null-out `parent_resource_id` is not offered (attachments are meaningless without a parent) — instead we simply skip and warn; default behavior is cascade.

Related-resource links are always cleaned up (edges only, no files).

### 5. View / Resource page (`ResourcePreview.tsx`)

Add two sections below the existing preview:

- **Source** — small badge line: `Source: UNEB (Examination Board)` when present.
- **Attached Resources** — hidden when empty. Each row: icon + title + [View] + [Download] buttons using `getR2OrSignedUrl('library-resources', file_path)`.
- **Related Resources** — hidden when empty. Uses existing `ResourceCard` in a compact grid; clicking opens that resource.

### 6. Resource card (`ResourceCard.tsx`)

Small source chip under the title when `source_name` is set (truncated on mobile). No layout regressions.

### 7. Responsiveness & preservation

- All new UI uses existing tokens, `Dialog`, `Command`/`Combobox`, `Badge` — mobile-first stacked layout, desktop 2-col where it fits.
- Existing filtering, education-level isolation, R2 upload path, RLS, and analytics remain untouched.
- Types file will auto-regenerate after the migration; UI code is written against the new columns/tables afterward.

### Files to change

- **New migration** (via `supabase--migration`): creates `resource_attachments`, `resource_relations`, extends `resources` with `source_type`, `source_name`, `source_ref_id`, adds GRANTs + RLS + `updated_at` trigger.
- **New**: `src/components/library/ResourceSourcePicker.tsx`, `src/components/library/ResourceAttachmentsEditor.tsx`, `src/components/library/RelatedResourcesPicker.tsx`.
- **Edit**: `src/components/library/UploadForm.tsx` (upload + wired to new components).
- **Edit**: `src/components/library/ResourcePreview.tsx` (Source / Attached / Related sections).
- **Edit**: `src/components/library/ResourceCard.tsx` (source chip).
- **Edit**: the existing resource edit dialog (locate during implementation — likely in `Library.tsx` or a sibling of `UploadForm`) to reuse the same three sub-components.
- **Edit**: delete handler to show attachment-aware confirm.

### Out of scope

- No new attachment types beyond Marking Guide are surfaced in the UI now (schema supports them).
- No `next/previous` typed relations in the UI yet (schema supports them via `relation_type`).

Confirm and I'll ship the migration first, then wire the UI once types regenerate.