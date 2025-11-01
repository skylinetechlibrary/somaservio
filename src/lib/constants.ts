export const EDUCATION_LEVELS = [
  { id: 'early_years', name: 'Early Years/Nursery Level' },
  { id: 'primary', name: 'Primary Level' },
  { id: 'secondary', name: 'Secondary Level' },
  { id: 'vocational', name: 'Vocational/College' },
  { id: 'university', name: 'University' },
] as const;

export const OTHER_VIDEO_CATEGORIES = {
  wisdom_videos: {
    name: 'Wisdom Videos',
    subcategories: [
      'Proverbs - Success',
      'Proverbs - Time',
      'Proverbs - Love',
      'Proverbs - Fear',
      'Proverbs - Money',
      'Proverbs - Wisdom',
      'Proverbs - Trust',
      'Proverbs - Friendship',
      'Idioms - Emotions',
      'Idioms - Success',
      'Idioms - Time',
      'Idioms - Friendship',
      'Idioms - Relationships',
      'Idioms - Work',
      'Idioms - Life',
      'Quotes - Life Advice',
      'Quotes - Daily Motivation',
      'Quotes - Work & Business',
      'Quotes - Famous People',
    ]
  },
  teachers_motivation: { name: "Teacher's Motivation", subcategories: [] },
  learners_motivation: { name: "Learner's Motivation", subcategories: [] },
  daily_motivation: { name: 'Daily Motivation', subcategories: [] },
  funny_school_times: { name: 'Funny School Times', subcategories: [] },
  speeches: { name: 'Speeches', subcategories: [] },
  sports_activities: { name: 'Sports Activities', subcategories: [] },
  aerobics: { name: 'Aerobics', subcategories: [] },
  teachers_workshops: { name: "Teacher's Workshops", subcategories: [] },
  learners_seminars: { name: "Learner's Seminars", subcategories: [] },
} as const;

export const CLASS_LEVELS_BY_EDUCATION = {
  early_years: [
    { id: 'baby_class', name: 'Baby Class', order: 1 },
    { id: 'middle_class', name: 'Middle Class', order: 2 },
    { id: 'top_class', name: 'Top Class', order: 3 },
  ],
  primary: [
    { id: 'primary_one', name: 'Primary One', order: 4 },
    { id: 'primary_two', name: 'Primary Two', order: 5 },
    { id: 'primary_three', name: 'Primary Three', order: 6 },
    { id: 'primary_four', name: 'Primary Four', order: 7 },
    { id: 'primary_five', name: 'Primary Five', order: 8 },
    { id: 'primary_six', name: 'Primary Six', order: 9 },
    { id: 'primary_seven', name: 'Primary Seven', order: 10 },
  ],
  secondary: [
    { id: 'senior_one', name: 'Senior One', order: 11 },
    { id: 'senior_two', name: 'Senior Two', order: 12 },
    { id: 'senior_three', name: 'Senior Three', order: 13 },
    { id: 'senior_four', name: 'Senior Four', order: 14 },
    { id: 'senior_five', name: 'Senior Five', order: 15 },
    { id: 'senior_six', name: 'Senior Six', order: 16 },
  ],
  vocational: [
    { id: 'certificate', name: 'Certificate', order: 17 },
    { id: 'diploma', name: 'Diploma', order: 18 },
  ],
  university: [
    { id: 'year_one', name: 'Year One', order: 19 },
    { id: 'year_two', name: 'Year Two', order: 20 },
    { id: 'year_three', name: 'Year Three', order: 21 },
    { id: 'year_four', name: 'Year Four', order: 22 },
    { id: 'year_five', name: 'Year Five', order: 23 },
  ],
} as const;

export const CLASS_LEVELS = [
  ...CLASS_LEVELS_BY_EDUCATION.early_years,
  ...CLASS_LEVELS_BY_EDUCATION.primary,
  ...CLASS_LEVELS_BY_EDUCATION.secondary,
] as const;

export const RESOURCE_TYPES = [
  { id: 'lesson_notes', name: 'Lesson Notes' },
  { id: 'schemes_of_work', name: 'Schemes of Work' },
  { id: 'past_papers', name: 'Past Papers' },
  { id: 'work_books', name: 'Work Books' },
  { id: 'curriculum', name: 'Curriculum' },
  { id: 'uneb_reports', name: 'UNEB Reports' },
  { id: 'uneb_timetables', name: 'UNEB Timetables' },
  { id: 'reading_books', name: 'Reading Books' },
] as const;

export const TERMS = [
  { id: 'term_1', name: 'Term 1' },
  { id: 'term_2', name: 'Term 2' },
  { id: 'term_3', name: 'Term 3' },
] as const;

export const SUBJECTS_BY_CLASS = {
  // Early years subjects
  baby_class: ['Play Activities', 'Songs', 'Stories'],
  middle_class: ['Play Activities', 'Songs', 'Stories'],
  top_class: ['Play Activities', 'Songs', 'Stories'],
  
  // Primary 1-3 subjects
  primary_one: ['English', 'Math', 'Literacy One', 'Literacy Two', 'Science', 'SST', 'Luganda', 'Lusoga', 'Luo', 'Acholi', 'Kiswahili', 'ICT', 'R.E', 'IRE', 'Music', 'Others'],
  primary_two: ['English', 'Math', 'Literacy One', 'Literacy Two', 'Science', 'SST', 'Luganda', 'Lusoga', 'Luo', 'Acholi', 'Kiswahili', 'ICT', 'R.E', 'IRE', 'Music', 'Others'],
  primary_three: ['English', 'Math', 'Literacy One', 'Literacy Two', 'Science', 'SST', 'Luganda', 'Lusoga', 'Luo', 'Acholi', 'Kiswahili', 'ICT', 'R.E', 'IRE', 'Music', 'Others'],
  
  // Primary 4-7 subjects
  primary_four: ['English', 'Math', 'Science', 'SST', 'CRE', 'IRE', 'Kiswahili', 'ICT'],
  primary_five: ['English', 'Math', 'Science', 'SST', 'CRE', 'IRE', 'Kiswahili', 'ICT'],
  primary_six: ['English', 'Math', 'Science', 'SST', 'CRE', 'IRE', 'Kiswahili', 'ICT'],
  primary_seven: ['English', 'Math', 'Science', 'SST', 'CRE', 'IRE', 'Kiswahili', 'ICT'],
  
  // Senior 1-4 subjects
  senior_one: ['English', 'Math', 'Biology', 'Chemistry', 'Physics', 'Agriculture', 'General Science', 'Food & Nutrition', 'Geography', 'History', 'Religious Education', 'IRE', 'Kiswahili', 'Fine Art', 'Sports', 'Tech Drawing', 'Political Education', 'Commerce', 'Entrepreneurship', 'Luganda', 'Lusoga', 'Acholi', 'Lango', 'Runyankole', 'Luo', 'Ateso', 'Lukenyi', 'French', 'Chinese', 'German', 'Latin', 'Arabic', 'Music & Drama', 'PE', 'Woodwork', 'Home Economics'],
  senior_two: ['English', 'Math', 'Biology', 'Chemistry', 'Physics', 'Agriculture', 'General Science', 'Food & Nutrition', 'Geography', 'History', 'Religious Education', 'IRE', 'Kiswahili', 'Fine Art', 'Sports', 'Tech Drawing', 'Political Education', 'Commerce', 'Entrepreneurship', 'Luganda', 'Lusoga', 'Acholi', 'Lango', 'Runyankole', 'Luo', 'Ateso', 'Lukenyi', 'French', 'Chinese', 'German', 'Latin', 'Arabic', 'Music & Drama', 'PE', 'Woodwork', 'Home Economics'],
  senior_three: ['English', 'Math', 'Biology', 'Chemistry', 'Physics', 'Agriculture', 'General Science', 'Food & Nutrition', 'Geography', 'History', 'Religious Education', 'IRE', 'Kiswahili', 'Fine Art', 'Sports', 'Tech Drawing', 'Political Education', 'Commerce', 'Entrepreneurship', 'Luganda', 'Lusoga', 'Acholi', 'Lango', 'Runyankole', 'Luo', 'Ateso', 'Lukenyi', 'French', 'Chinese', 'German', 'Latin', 'Arabic', 'Music & Drama', 'PE', 'Woodwork', 'Home Economics'],
  senior_four: ['English', 'Math', 'Biology', 'Chemistry', 'Physics', 'Agriculture', 'General Science', 'Food & Nutrition', 'Geography', 'History', 'Religious Education', 'IRE', 'Kiswahili', 'Fine Art', 'Sports', 'Tech Drawing', 'Political Education', 'Commerce', 'Entrepreneurship', 'Luganda', 'Lusoga', 'Acholi', 'Lango', 'Runyankole', 'Luo', 'Ateso', 'Lukenyi', 'French', 'Chinese', 'German', 'Latin', 'Arabic', 'Music & Drama', 'PE', 'Woodwork', 'Home Economics'],
  
  // Senior 5-6 subjects (advanced level)
  senior_five: ['English', 'Math', 'Biology', 'Chemistry', 'Physics', 'Agriculture', 'General Science', 'Food & Nutrition', 'Geography', 'History', 'Religious Education', 'IRE', 'Kiswahili', 'Fine Art', 'Sports', 'Tech Drawing', 'Political Education', 'Commerce', 'Entrepreneurship', 'Luganda', 'Lusoga', 'Acholi', 'Lango', 'Runyankole', 'Luo', 'Ateso', 'Lukenyi', 'French', 'Chinese', 'German', 'Latin', 'Arabic', 'Music & Drama', 'PE', 'Woodwork', 'Home Economics'],
  senior_six: ['English', 'Math', 'Biology', 'Chemistry', 'Physics', 'Agriculture', 'General Science', 'Food & Nutrition', 'Geography', 'History', 'Religious Education', 'IRE', 'Kiswahili', 'Fine Art', 'Sports', 'Tech Drawing', 'Political Education', 'Commerce', 'Entrepreneurship', 'Luganda', 'Lusoga', 'Acholi', 'Lango', 'Runyankole', 'Luo', 'Ateso', 'Lukenyi', 'French', 'Chinese', 'German', 'Latin', 'Arabic', 'Music & Drama', 'PE', 'Woodwork', 'Home Economics'],
} as const;

// All unique subjects across all classes
export const SUBJECTS = Array.from(
  new Set(
    Object.values(SUBJECTS_BY_CLASS).flat()
  )
).sort();

export type EducationLevel = typeof EDUCATION_LEVELS[number]['id'];
export type ClassLevel = keyof typeof SUBJECTS_BY_CLASS;
export type ResourceType = typeof RESOURCE_TYPES[number]['id'];
export type Term = typeof TERMS[number]['id'];