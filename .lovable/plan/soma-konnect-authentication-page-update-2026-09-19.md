# SOMA KONNECT authentication page update

## Goal
Match the supplied Sign In and Sign Up references while preserving the current registration, profile, curriculum, verification, password-reset, role, and school-approval systems.

## Implementation

### Authentication safety
- Extend the existing server-side account check to return the account’s verified sign-in provider from Supabase Auth identities, rather than guessing in the browser.
- Use the server result to guide login: email/password accounts keep password login; Google accounts are directed to Google with a clear message when the wrong method is attempted.
- Keep only providers actually enabled in the connected Supabase project. Current verification shows **email/password and Google are enabled**; Microsoft, Facebook, and Apple are not, so they will not be presented as usable.
- Replace the current Google callback age heuristic and account-deletion behavior. No authentication mismatch will delete, merge, relink, or change an account or role.
- Keep email verification, session handling, profile completion, role assignment, and redirect behavior intact.

### Sign In design
- Replace the current split promotional layout with the supplied centered white authentication card on a soft blue background.
- Match the reference heading, subtitle, segmented Sign In/Sign Up control, social-login row, divider, labeled rounded inputs, Remember me, Forgot password, and full-width blue action button.
- Preserve password visibility and the existing password-reset dialog/page.
- Remember only the email address when requested; never store a password.

### Sign Up design
- Match the supplied desktop field arrangement and stack it cleanly on smaller screens.
- Preserve the existing fields and logic: names, email, country/contact number, role, curriculum, education level, password, terms, email verification, and draft recovery.
- Keep country, curriculum, and education levels loaded from the existing admin-managed configuration.
- Keep phone digits validated and save them with the selected country’s current dialing code.

### School registration
- Remove the separate Register School button below the form.
- Add **Register School** inside “I am registering as.” Selecting it navigates to the existing `/register-school` flow instead of submitting the normal-user form.
- Do not alter school ownership, approval, membership, or school-admin permissions.

### Verification
- Check desktop and mobile layouts against the references, including no horizontal overflow.
- Test email login validation, password visibility, forgot-password opening, provider guidance, role selection, and Register School routing.
- Test the dynamic country → curriculum → education-level cascade without changing its data source.
