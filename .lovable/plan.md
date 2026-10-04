# Redesign the Courses page and cards

## What will change
- Rebuild the mobile Courses header, category tabs, search, active-filter chips, and course listing to closely follow the supplied reference while preserving all existing filtering and navigation.
- Redesign `CourseCard` into a richer marketplace card with a wide cover, creator row, academic metadata, price/rating information, enrollment stats, and a clear learning action.
- Use the same redesigned card on desktop in a responsive multi-column grid.
- Replace the country text badge such as “UG” with the creator/uploader country flag, using the creator profile’s country when available and falling back to the course country.

## Responsive behavior
- Mobile: one full-width card per row, compact controls, horizontally scrollable category tabs, and no horizontal page overflow.
- Desktop: retain a wider content area and multi-column card grid while keeping the new card design.

## Technical details
- Extend the existing course query only enough to include the creator’s country flag and keep the current course filters, permissions, routes, and backend structures unchanged.
- Continue using semantic design tokens and optimized lazy-loaded images.
- Verify the Courses page on phone and desktop, including flag rendering and empty/loading states.
