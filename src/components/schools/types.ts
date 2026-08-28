export interface School {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  category: 'nursery' | 'primary' | 'secondary' | 'mixed';
  district: string;
  curriculum: 'local' | 'cambridge' | 'international' | 'mixed';
  school_code?: string;
  motto?: string;
  description?: string;
  about?: string;
  mission?: string;
  vision?: string;
  history?: string;
  facilities?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logo_url?: string;
  cover_image_url?: string;
  location_lat?: number;
  location_lng?: number;
  facebook?: string;
  twitter?: string;
  instagram?: string;
  youtube?: string;
  whatsapp?: string;
  is_verified: boolean;
  is_active: boolean;
  view_count: number;
  share_count?: number;
  created_at: string;
  updated_at: string;
  average_rating?: number;
  followers_count?: number;
  ratings_count?: number;
  boarding_type?: string | null;
  gender_type?: string | null;
  intro_video_url?: string | null;
  intro_video_path?: string | null;
  intro_video_thumbnail_url?: string | null;
  intro_video_thumbnail_path?: string | null;

}

export const BOARDING_TYPES = [
  { value: 'Day', label: 'Day' },
  { value: 'Boarding', label: 'Boarding' },
  { value: 'Day & Boarding', label: 'Day & Boarding' },
] as const;

export const GENDER_TYPES = [
  { value: 'Mixed', label: 'Mixed' },
  { value: 'Boys Only', label: 'Boys Only' },
  { value: 'Girls Only', label: 'Girls Only' },
] as const;

export interface SchoolAdministration {
  id: string;
  school_id: string;
  role: string;
  name: string;
  title?: string;
  photo_url?: string;
  bio?: string;
  display_order: number;
  created_at: string;
}

export interface SchoolRating {
  id: string;
  school_id: string;
  user_id: string;
  rating: number;
  created_at: string;
  updated_at: string;
}

export interface SchoolReview {
  id: string;
  school_id: string;
  user_id: string;
  content: string;
  is_approved: boolean;
  created_at: string;
  updated_at: string;
  user?: {
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

export interface SchoolUpdate {
  id: string;
  school_id: string;
  title: string;
  content: string;
  update_type: 'announcement' | 'event' | 'achievement' | 'notice' | 'news' | 'academic';
  event_date?: string;
  event_end_date?: string | null;
  event_time?: string | null;
  event_location?: string | null;
  image_url?: string;
  image_path?: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface SchoolMedia {
  id: string;
  school_id: string;
  media_type: 'photo' | 'video';
  url: string;
  title?: string | null;
  description?: string | null;
  event_name?: string | null;
  event_date?: string | null;
  category?: string | null;
  album?: string | null;
  tags?: string[] | null;
  class_id?: string | null;
  is_featured?: boolean | null;
  is_public?: boolean | null;
  cover_url?: string | null;
  sort_order?: number | null;
  image_path?: string | null;
  is_downloadable?: boolean | null;
  likes_count?: number | null;
  share_count?: number | null;
  download_count?: number | null;
  created_at: string;
  updated_at?: string;
}

export interface SchoolAcademics {
  id: string;
  school_id: string;
  academic_year?: string;
  performance_summary?: string;
  subjects_offered?: string[];
  admission_requirements?: string;
  fees_structure_url?: string;
  circulars?: string[];
  created_at: string;
  updated_at: string;
}

export interface SchoolFilters {
  search: string;
  category: string;
  district: string;
  curriculum: string;
}

export const SCHOOL_CATEGORIES = [
  { value: 'nursery', label: 'Nursery' },
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'mixed', label: 'Mixed' },
] as const;

export const CURRICULUM_TYPES = [
  { value: 'local', label: 'Local' },
  { value: 'cambridge', label: 'Cambridge' },
  { value: 'international', label: 'International' },
  { value: 'mixed', label: 'Mixed' },
] as const;

export const UGANDA_DISTRICTS = [
  'Abim', 'Adjumani', 'Agago', 'Alebtong', 'Amolatar', 'Amudat', 'Amuria', 'Amuru', 'Apac', 'Arua',
  'Budaka', 'Bududa', 'Bugiri', 'Bugweri', 'Buhweju', 'Buikwe', 'Bukedea', 'Bukomansimbi', 'Bukwo',
  'Bulambuli', 'Buliisa', 'Bundibugyo', 'Bunyangabu', 'Bushenyi', 'Busia', 'Butaleja', 'Butambala',
  'Butebo', 'Buvuma', 'Buyende', 'Dokolo', 'Entebbe', 'Fort Portal', 'Gomba', 'Gulu', 'Hoima',
  'Ibanda', 'Iganga', 'Isingiro', 'Jinja', 'Kaabong', 'Kabale', 'Kabarole', 'Kaberamaido', 'Kagadi',
  'Kakumiro', 'Kalaki', 'Kalangala', 'Kaliro', 'Kalungu', 'Kampala', 'Kamuli', 'Kamwenge',
  'Kanungu', 'Kapchorwa', 'Kapelebyong', 'Karenga', 'Kasanda', 'Kasese', 'Katakwi', 'Kayunga',
  'Kazo', 'Kibaale', 'Kiboga', 'Kibuku', 'Kikuube', 'Kiruhura', 'Kiryandongo', 'Kisoro', 'Kitagwenda',
  'Kitgum', 'Koboko', 'Kole', 'Kotido', 'Kumi', 'Kwania', 'Kween', 'Kyankwanzi', 'Kyegegwa',
  'Kyenjojo', 'Kyotera', 'Lamwo', 'Lira', 'Luuka', 'Luweero', 'Lwengo', 'Lyantonde', 'Madi-Okollo',
  'Manafwa', 'Maracha', 'Masaka', 'Masindi', 'Mayuge', 'Mbale', 'Mbarara', 'Mitooma', 'Mityana',
  'Moroto', 'Moyo', 'Mpigi', 'Mubende', 'Mukono', 'Nabilatuk', 'Nakapiripirit', 'Nakaseke',
  'Nakasongola', 'Namayingo', 'Namisindwa', 'Namutumba', 'Napak', 'Nebbi', 'Ngora', 'Ntoroko',
  'Ntungamo', 'Nwoya', 'Obongi', 'Omoro', 'Otuke', 'Oyam', 'Pader', 'Pakwach', 'Pallisa', 'Rakai',
  'Rubanda', 'Rubirizi', 'Rukiga', 'Rukungiri', 'Rwampara', 'Sembabule', 'Serere', 'Sheema',
  'Sironko', 'Soroti', 'Terego', 'Tororo', 'Wakiso', 'Yumbe', 'Zombo', 'Other'
] as const;

