# Refine Courses navigation and controls

## Changes
- Show the existing mobile bottom navigation on the Courses listing, course details, and learner course screens, with enough bottom spacing so it never covers content.
- Move the grid/list switch beside the AI control on both phone and desktop, matching the segmented control used in the School Memo page.
- Keep the filter button beside AI on mobile only; desktop continues using the visible existing category-aware filters.
- Remove the grid/list switch beside Create on desktop.
- Show every course category directly on desktop; on mobile, keep the compact main categories and make More open the remaining categories.
- Make grid and list modes visibly change the course layout on both phone and desktop.
- Improve course-price contrast so the amount stays clear in normal and hover states.

## Preserved behavior
- Keep the existing filters and their category-dependent options and data logic unchanged.
- Keep course navigation, permissions, pricing, enrollment, and backend data unchanged.

## Verification
- Check phone and desktop layouts, More category selection, grid/list switching, bottom navigation visibility, price readability, overflow, and browser errors.
