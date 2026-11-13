/**
 * Profile columns the app may read. Phone numbers are not readable by the
 * browser (column-level grant); read your own via the `get_my_profile_phone`
 * RPC. Never use select("*") on profiles — it is refused.
 */
export const PROFILE_COLUMNS =
  "id, first_name, last_name, school_or_workplace, qualification, teaching_experience, subject, title_at_workplace, created_at, updated_at, email, bio, avatar_url, is_verified, youtube, tiktok, facebook, linkedin, instagram, twitter, whatsapp, theme_preference, education_level, banner_url, social_links, account_type, is_suspended, suspended_at, country_id, curriculum_id";
