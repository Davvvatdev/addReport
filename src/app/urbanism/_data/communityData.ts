export interface DegreeTrack {
  id: string;
  label: string;
  code: string;
}

export interface CommunityCircle {
  id: string;
  code: string;
  shortLabel: string;
  category: string;
  title: string;
  description: string;
  topics: string[];
  featured: boolean;
  /** مکان روی نقشهٔ پردیس، به‌صورت [طول، عرض] */
  coords: [number, number];
  zoom: number;
  landmark: string;
  accent: string;
  accentGlow: string;
  iconName: 'compass' | 'book' | 'layers' | 'footprints';
}

export interface UrbanTool {
  id: string;
  label: string;
}

export interface WorkflowStep {
  step: string;
  code: string;
  title: string;
  description: string;
}

export interface SampleStudioThread {
  id: string;
  circleId: string;
  tag: string;
  code: string;
  title: string;
  summary: string;
  deliverable: string;
}

export interface MembershipPayload {
  fullName: string;
  contact: string;
  trackId: string;
  trackLabel: string;
  entryYear: string;
  circleId: string;
  circleTitle: string;
  tools: string[];
  note: string;
}

export const DEGREE_TRACKS: DegreeTrack[] = [
  { id: 'bs-urban', label: 'کارشناسی شهرسازی', code: 'B.Sc' },
  { id: 'ms-urban-design', label: 'ارشد طراحی شهری', code: 'M.UD' },
  { id: 'ms-urban-planning', label: 'ارشد برنامه‌ریزی شهری و منطقه‌ای', code: 'M.UP' },
  { id: 'ms-urban-mgmt', label: 'ارشد مدیریت شهری', code: 'M.UM' },
  { id: 'phd-urban', label: 'دکتری شهرسازی', code: 'Ph.D' },
];

export const COMMUNITY_CIRCLES: CommunityCircle[] = [
  {
    id: 'atelier-critique',
    code: 'SH-01',
    shortLabel: 'آتلیه و طراحی',
    category: 'آتلیه و پروژه',
    title: 'نقد پروژه‌های شهری و هم‌تیمی آتلیه',
    description:
      'هم‌فکری درباره طرح‌های استودیویی، کرکسیون همتایان، استاندارد شیت‌بندی و پیدا کردن هم‌گروهی برای آتلیه‌های طراحی و برنامه‌ریزی شهری.',
    topics: ['شیت‌بندی و گرافیک ارائه', 'هم‌تیمی پروژه آتلیه', 'نقد آلترناتیوهای مداخله'],
    featured: true,
    coords: [51.3962, 35.7003],
    zoom: 17.2,
    landmark: 'دانشکده هنرهای زیبا',
    accent: '#38bdf8',
    accentGlow: 'rgba(56, 189, 248, 0.45)',
    iconName: 'compass',
  },
  {
    id: 'notes-archive',
    code: 'SH-02',
    shortLabel: 'منابع و جزوه‌ها',
    category: 'منابع درسی',
    title: 'آرشیو جزوه‌ها و رفرنس‌های دانشکده',
    description:
      'گردآوری ساختاریافته جزوه‌های دروس پایه و تخصصی، خلاصه متون نظری شهرسازی، ضوابط طرح‌های شهری و منابع آزمون‌ها.',
    topics: ['نظریه‌های شهرسازی', 'ضوابط و طرح تفصیلی', 'خلاصه دروس و منابع'],
    featured: false,
    coords: [51.3936, 35.7019],
    zoom: 17.2,
    landmark: 'کتابخانه مرکزی',
    accent: '#a78bfa',
    accentGlow: 'rgba(167, 139, 250, 0.45)',
    iconName: 'book',
  },
  {
    id: 'gis-data',
    code: 'SH-03',
    shortLabel: 'GIS و تحلیل فضایی',
    category: 'فنی و نقشه',
    title: 'حلقه GIS، تحلیل فضایی و ترسیم',
    description:
      'تبادل تجربه کار با لایه‌های مکانی، کارتوگرافی تحلیلی، اتوکد، QGIS، اسپیس سینتکس و مصورسازی داده‌های شهری.',
    topics: ['QGIS / ArcGIS', 'کارتوگرافی و لایه‌های پایه', 'Space Syntax و پایتون'],
    featured: false,
    coords: [51.3955, 35.7040],
    zoom: 17.2,
    landmark: 'دانشکده فنی',
    accent: '#34d399',
    accentGlow: 'rgba(52, 211, 153, 0.45)',
    iconName: 'layers',
  },
  {
    id: 'field-walks',
    code: 'SH-04',
    shortLabel: 'تهران‌گردی و میدانی',
    category: 'بازدید شهری',
    title: 'گشت‌های میدانی و نشست‌های تهران‌گردی',
    description:
      'برداشت میدانی و خوانش جمعی بافت تاریخی، فضاهای عمومی، محورهای پیاده و پروژه‌های بازآفرینی شهری در محله‌های تهران.',
    topics: ['خوانش بافت تاریخی', 'ارزیابی فضای عمومی', 'عکاسی و اسکیس شهری'],
    featured: true,
    coords: [51.3982, 35.7022],
    zoom: 17.2,
    landmark: 'خیابان ۱۶ آذر',
    accent: '#fbbf24',
    accentGlow: 'rgba(251, 191, 36, 0.45)',
    iconName: 'footprints',
  },
];

export const URBAN_TOOLS: UrbanTool[] = [
  { id: 'autocad', label: 'AutoCAD' },
  { id: 'gis', label: 'ArcGIS / QGIS' },
  { id: 'adobe', label: 'Photoshop / Illustrator' },
  { id: 'modeling', label: 'SketchUp / Rhino' },
  { id: 'python-data', label: 'تحلیل داده شهری' },
  { id: 'research', label: 'پژوهش و گزارش‌نویسی' },
];

export const QUICK_GOALS: string[] = [
  'پیدا کردن هم‌تیمی برای پروژه آتلیه',
  'دسترسی و مشارکت در آرشیو جزوه‌ها',
  'همکاری در نقشه‌کشی و تحلیل GIS',
  'شرکت در گشت‌های میدانی تهران',
];

export const STUDIO_WORKFLOW_STEPS: WorkflowStep[] = [
  {
    step: '۰۱',
    code: 'PHASE 01',
    title: 'انتخاب حلقه تخصصی',
    description:
      'بر اساس نیاز ترم جاری خود، بین آتلیه، منابع درسی، کارگاه نقشه و GIS یا گشت‌های میدانی حلقه اصلی را انتخاب کنید.',
  },
  {
    step: '۰۲',
    code: 'PHASE 02',
    title: 'تکمیل کارت استودیویی عضویت',
    description:
      'مقطع، گرایش، راه ارتباطی دانشگاهی یا تلگرام و ابزارهای تخصصی خود را در مودال دو مرحله‌ای ثبت کنید.',
  },
  {
    step: '۰۳',
    code: 'PHASE 03',
    title: 'هم‌افزایی در پروژه و شهر',
    description:
      'پس از ثبت مشخصات، کارت عضویت شما آماده هم‌گروهی در پروژه‌های آتلیه، تبادل لایه‌های مکانی و نشست‌های دانشکده است.',
  },
];

/**
 * موضوعات نمونه برای نمایش سازوکار تابلو هم‌فکری (برچسب‌گذاری‌شده به‌عنوان نمونه نمایشی)
 */
export const SAMPLE_STUDIO_THREADS: SampleStudioThread[] = [
  {
    id: 'sample-atelier-12',
    circleId: 'atelier-critique',
    tag: 'آتلیه طراحی شهری',
    code: 'EX-01',
    title: 'هم‌فکری شیت‌بندی و تحلیل سایت محور انقلاب – کارگر',
    summary:
      'نمونه موضوع هم‌فکری: بررسی سلسله‌مراتب دسترسی پیاده، لبه فعال همکف و چیدمان دیاگرام‌های تحلیلی شیت نهایی.',
    deliverable: 'دیاگرام ساختار فضایی + مقاطع عرضی خیابان',
  },
  {
    id: 'sample-gis-layers',
    circleId: 'gis-data',
    tag: 'فنی و نقشه',
    code: 'EX-02',
    title: 'استانداردسازی استایل نقشه‌های کاربری اراضی در QGIS',
    summary:
      'نمونه موضوع فنی: اشتراک پالت رنگی استاندارد کاربری‌های شهری، نحوه خروجی برداری تمیز برای شیت آتلیه و رفع خطای سیستم تصویر.',
    deliverable: 'فایل استایل QML + راهنمای سیستم مختصات UTM 39N',
  },
  {
    id: 'sample-walk-lalehzar',
    circleId: 'field-walks',
    tag: 'بازدید میدانی',
    code: 'EX-03',
    title: 'پرونده خوانش میدانی گذرهای تاریخی بهارستان و لاله‌زار',
    summary:
      'نمونه برنامه بازدید: مستندسازی جداره‌ها، گره‌های خاطره‌جمعی و کیفیت پیاده‌مداری در بافت مرکزی تهران همراه با کروکی میدانی.',
    deliverable: 'مسیر پیشنهادی پیاده‌روی + چک‌لیست برداشت میدانی',
  },
];

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TELEGRAM_REGEX = /^@[a-zA-Z][a-zA-Z0-9_]{3,31}$/;

export interface ValidationErrors {
  fullName?: string;
  contact?: string;
  trackId?: string;
  circleId?: string;
}

export function validateMembershipForm(input: {
  fullName: string;
  contact: string;
  trackId: string;
  circleId: string;
}): { valid: boolean; errors: ValidationErrors } {
  const errors: ValidationErrors = {};
  const trimmedName = (input.fullName || '').trim();
  const trimmedContact = (input.contact || '').trim();

  if (trimmedName.length < 2) {
    errors.fullName = 'لطفاً نام و نام خانوادگی را حداقل با ۲ کاراکتر وارد کنید.';
  }

  if (!EMAIL_REGEX.test(trimmedContact) && !TELEGRAM_REGEX.test(trimmedContact)) {
    errors.contact = 'لطفاً ایمیل دانشگاهی (مثلاً ut.ac.ir) یا آیدی تلگرام با @ وارد کنید.';
  }

  if (!input.trackId) {
    errors.trackId = 'لطفاً مقطع یا گرایش خود را انتخاب کنید.';
  }

  if (!input.circleId) {
    errors.circleId = 'لطفاً یکی از بخش‌های کامیونیتی را انتخاب کنید.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/** نمای کلی پردیس دانشگاه تهران (مختصات تقریبی) */
export const CAMPUS_OVERVIEW: { center: [number, number]; zoom: number } = {
  center: [51.3955, 35.7022],
  zoom: 15.6,
};

/** حدود تقریبی پردیس، حلقهٔ بسته از [طول، عرض] */
export const UT_CAMPUS_POLYGON: [number, number][] = [
  [51.3918, 35.7048],
  [51.3994, 35.7048],
  [51.3994, 35.6996],
  [51.3918, 35.6996],
  [51.3918, 35.7048],
];
