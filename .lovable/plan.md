## Goal
Introduce a shared, professional pagination component and roll it out across public content pages (20/page) and admin/management pages (25/page), preserving filters, search, sorting, and Studio channel selection.

## 1. Shared component
Create `src/components/ui/pagination-controls.tsx`:
- Props: `page`, `totalPages`, `onPageChange`, `siblingCount` (default 1).
- Renders: `Prev` button, first page, left ellipsis, sibling window around current, right ellipsis, last page, `Next` button.
- Current page highlighted. Fully responsive (icons + label collapses on mobile, tabular numbers).
- Built on shadcn `Button` with existing design tokens.

Create `src/hooks/usePagination.ts`:
- `usePagination({ pageSize, resetKey })` returns `{ page, setPage, from, to, reset }`.
- Auto-resets to 1 whenever `resetKey` (stringified filters/search/sort/channel) changes.
- Scrolls to top on page change (opt-out flag).

Constants in `src/lib/constants.ts`:
- `PUBLIC_PAGE_SIZE = 20`, `ADMIN_PAGE_SIZE = 25`.

## 2. Server-side pagination pattern
Where lists are fetched from Supabase, switch to:
```ts
const { data, count } = await supabase
  .from(table).select('*', { count: 'exact' })
  .range(from, to)...
```
Return `{ rows, total }` from hooks; page derives `totalPages = ceil(total / pageSize)`.

## 3. Public pages (20/page) — server-paginated
- `src/pages/Schools.tsx` + `src/hooks/useSchools.tsx` (list hook, not trending).
- `src/pages/Videos.tsx` educational grid (keep TikTok vertical feed infinite — excluded per spec).
- `src/pages/Library.tsx` resources grid + `ResourceList`.
- `src/pages/Jobs.tsx` job list.
- `src/pages/JobSeekers.tsx`.
- `src/pages/Services.tsx` providers + products.
- `src/pages/Exams.tsx` exams list.
- `src/pages/Anthems.tsx`.
- `src/pages/SavedJobs.tsx`, `src/pages/MyApplications.tsx`, `src/pages/Profile.tsx` (Videos/Resources/Uploads/Downloads tabs).
- School public tabs: `SchoolResourcesPublicTab`, `SchoolUpdatesTab`, `SchoolMemoTab`.

## 4. Studio & management pages (25/page)
- `src/pages/studio/StudioVideos.tsx`, `StudioComments.tsx`, `StudioOrders.tsx`, `StudioResources.tsx`, `StudioAudience.tsx`, `StudioCopyright.tsx`, `StudioAnnouncements.tsx`, `StudioSchoolClasses.tsx`, `StudioSchoolTeachers.tsx`.
- School owner tabs: `SchoolLearnersTab`, `SchoolTeachersTab`, `SchoolAdministratorsTab`, `SchoolApplicationsTab`, `SchoolQuizzesTab`, `SchoolResourcesTab`, `SchoolUpdatesTab`, `SchoolActivityTab`, `SchoolDisciplineTab`, `SchoolClassesTab`, `SchoolMediaTab`.
- `src/pages/AdminDashboard.tsx` all list tabs (users, schools, providers, exam boards, resources, videos, jobs, communications, resource types).
- `src/pages/EmployerDashboard.tsx`, `ExamBoardDashboard.tsx` (Orders, MyExams), `ProviderDashboard.tsx`.

Preserve `useStudioChannel` selection (already persisted in localStorage) — pagination only resets when filters/search/sort change, not on channel switch unless the channel is part of the query key.

## 5. Filter/search reset behavior
- `resetKey = JSON.stringify({ search, filters, sort, channelId? })` fed into `usePagination`. Page resets automatically on change. Channel change WILL reset (correct — different dataset).

## 6. Explicitly excluded (infinite scroll retained)
- `src/pages/Messages.tsx` + `ConversationList`, `ChatWindow` (chat).
- `src/pages/LiveNow.tsx`, live session lists, `VideoFeed` TikTok vertical feed (live/feed).
- Notification bell dropdown.

## 7. Verification
- After each batch, spot-check via Playwright: schools list, admin users, studio videos — confirm Prev/Next work, page indicator updates, filters reset to page 1, refresh keeps channel.

## Technical notes
- Reuse existing `useStableAsync` where hooks already use it; just add `range()` + `count: 'exact'`.
- Where in-memory pagination is currently used (e.g. `SchoolsList`), replace with the shared component and lift page state to the parent when server pagination is added.
- No DB migrations required.
