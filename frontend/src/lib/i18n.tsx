"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";

export type Lang = "en" | "ta";

const dict = {
  appName: { en: "Buildathon Check-in", ta: "பில்டத்தான் வருகைப் பதிவு" },
  checkingQr: { en: "Checking QR code…", ta: "QR குறியீடு சரிபார்க்கப்படுகிறது…" },
  scanTitle: { en: "Scan the QR code", ta: "QR குறியீட்டை ஸ்கேன் செய்யுங்கள்" },
  scanHelp: {
    en: "Scan the QR code shown by the organizers to start check-in.",
    ta: "வருகைப் பதிவைத் தொடங்க ஏற்பாட்டாளர்கள் காட்டும் QR குறியீட்டை ஸ்கேன் செய்யுங்கள்.",
  },
  openScanner: { en: "Open camera scanner", ta: "கேமரா ஸ்கேனரைத் திற" },
  closeScanner: { en: "Close scanner", ta: "ஸ்கேனரை மூடு" },
  notAttendxQr: { en: "This is not an AttendX check-in QR code.", ta: "இது AttendX வருகைப் பதிவு QR அல்ல." },
  phoneTitle: { en: "Enter your registered phone number", ta: "பதிவு செய்த தொலைபேசி எண்ணை உள்ளிடுங்கள்" },
  phoneHelp: {
    en: "Use the number of any team member registered for this event.",
    ta: "இந்த நிகழ்வுக்குப் பதிவு செய்த அணி உறுப்பினர் எவருடைய எண்ணையும் பயன்படுத்தலாம்.",
  },
  continue: { en: "Continue", ta: "தொடரவும்" },
  isThisYourTeam: { en: "Is this your team?", ta: "இது உங்கள் அணியா?" },
  leader: { en: "Leader", ta: "தலைவர்" },
  members: { en: "Members", ta: "உறுப்பினர்கள்" },
  yesMyTeam: { en: "Yes, this is my team", ta: "ஆம், இது என் அணி" },
  notMyTeam: { en: "No, change number", ta: "இல்லை, எண்ணை மாற்று" },
  session: { en: "Session", ta: "அமர்வு" },
  firstSession: { en: "First Session", ta: "முதல் அமர்வு" },
  secondSession: { en: "Second Session", ta: "இரண்டாம் அமர்வு" },
  project: { en: "Project", ta: "திட்டம்" },
  abstract: { en: "Abstract", ta: "சுருக்கம்" },
  showMore: { en: "Show more", ta: "மேலும் காட்டு" },
  showLess: { en: "Show less", ta: "குறைவாகக் காட்டு" },
  noAbstract: { en: "No abstract submitted yet.", ta: "இன்னும் சுருக்கம் சமர்ப்பிக்கப்படவில்லை." },
  attendance: { en: "Attendance", ta: "வருகை" },
  present: { en: "Present", ta: "வந்துள்ளார்" },
  absent: { en: "Absent", ta: "வரவில்லை" },
  presentCount: { en: "present", ta: "பேர் வருகை" },
  projectStatus: { en: "Project status", ta: "திட்ட நிலை" },
  fullyBuilt: { en: "Project fully built", ta: "திட்டம் முழுமையாக உருவாக்கப்பட்டது" },
  fullyBuiltHelp: { en: "Tick only if the product works end to end.", ta: "தயாரிப்பு முழுமையாக இயங்கினால் மட்டும் டிக் செய்யுங்கள்." },
  currentStage: { en: "Current stage", ta: "தற்போதைய நிலை" },
  completion: { en: "Completion", ta: "நிறைவு" },
  productDetails: { en: "Product details", ta: "தயாரிப்பு விவரங்கள்" },
  productDetailsHint: { en: "What does your product do? Hardware, tech used…", ta: "உங்கள் தயாரிப்பு என்ன செய்கிறது? பயன்படுத்திய தொழில்நுட்பம்…" },
  progressNote: { en: "What's done / what's pending", ta: "என்ன முடிந்தது / என்ன மீதம்" },
  demoUrl: { en: "Demo link (optional)", ta: "டெமோ இணைப்பு (விருப்பம்)" },
  repoUrl: { en: "GitHub / repo link (optional)", ta: "GitHub இணைப்பு (விருப்பம்)" },
  review: { en: "Review", ta: "சரிபார்" },
  reviewTitle: { en: "Check before submitting", ta: "சமர்ப்பிக்கும் முன் சரிபாருங்கள்" },
  edit: { en: "Edit", ta: "திருத்து" },
  submit: { en: "Submit", ta: "சமர்ப்பி" },
  submitting: { en: "Submitting…", ta: "சமர்ப்பிக்கப்படுகிறது…" },
  retry: { en: "Retry", ta: "மீண்டும் முயல்" },
  alreadySubmitted: {
    en: "Your team already checked in for this session. Submitting again will update it.",
    ta: "இந்த அமர்வுக்கு உங்கள் அணி ஏற்கனவே பதிவு செய்துள்ளது. மீண்டும் சமர்ப்பித்தால் புதுப்பிக்கப்படும்.",
  },
  successTitle: { en: "Check-in complete!", ta: "வருகைப் பதிவு முடிந்தது!" },
  updatedTitle: { en: "Check-in updated!", ta: "வருகைப் பதிவு புதுப்பிக்கப்பட்டது!" },
  submittedAt: { en: "Submitted at", ta: "சமர்ப்பித்த நேரம்" },
  updatedAt: { en: "Updated at", ta: "புதுப்பித்த நேரம்" },
  fixMistake: { en: "Made a mistake? Edit check-in", ta: "தவறா? பதிவைத் திருத்து" },
  done: { en: "Done", ta: "முடிந்தது" },
  sessionExpired: { en: "Your check-in expired. Please scan the QR code again.", ta: "உங்கள் பதிவு நேரம் முடிந்தது. QR-ஐ மீண்டும் ஸ்கேன் செய்யுங்கள்." },
  loading: { en: "Loading…", ta: "ஏற்றப்படுகிறது…" },
  stage_IDEA: { en: "Idea", ta: "யோசனை" },
  stage_DESIGN: { en: "Design", ta: "வடிவமைப்பு" },
  stage_DEVELOPMENT: { en: "Development", ta: "உருவாக்கம்" },
  stage_TESTING: { en: "Testing", ta: "சோதனை" },
  stage_COMPLETED: { en: "Completed", ta: "முடிந்தது" },
} as const;

export type DictKey = keyof typeof dict;

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: DictKey) => string;
}

const I18nContext = createContext<I18n | null>(null);

// Language choice lives in localStorage (per phone) with an in-memory fallback.
const STORAGE_KEY = "attendx-lang";
let memoryLang: Lang = "en";
const listeners = new Set<() => void>();

function readLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "ta" || saved === "en") return saved;
  } catch {
    // storage unavailable
  }
  return memoryLang;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  // Server render always uses English; the browser switches to the saved language after hydration.
  const lang = useSyncExternalStore(subscribe, readLang, () => "en" as Lang);

  const setLang = useCallback((next: Lang) => {
    memoryLang = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
    listeners.forEach((l) => l());
  }, []);

  const t = useCallback((key: DictKey) => dict[key][lang], [lang]);

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
