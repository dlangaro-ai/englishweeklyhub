// ── HOW THIS WORKS ──────────────────────────────────────────────────────────
// This file only holds the STARTING content for each week. Once you use the
// "✏️ Edit" buttons on the live site to change something, your edits are
// saved to Vercel Blob storage and take over as the real content from then
// on — editing this file after that point will no longer change what
// students see. Think of the data below as the factory-reset defaults.
//
// Field cheat sheet:
//   title      -> short, friendly week title students see on their card
//   unit       -> the topic/unit name shown under the title
//   summary      / summaryImage  -> "This week" text + optional picture
//   summaryButtons -> link buttons under the "This week" message
//   books        / bookImage     -> "Books used" rich text + optional picture
//   homework     / homeworkImage -> "Homework" rich text + optional picture
//   bonusText    / bonusImage    -> "Bonus" teaser text + optional picture
//   libraryText  / libraryLinks  -> "Resources" rich-text notes + website links
//   libraryImage                 -> "Library" picture
//   published  -> true = students can open this week, false = shows "Soon"
//   extraActivities -> bonus links/videos/PDFs, shown on the Bonus sub-page
// ────────────────────────────────────────────────────────────────────────────

export type ExtraActivity = {
  id: string;
  title: string;
  description?: string;
  href?: string;
  resourceType?: "link" | "video" | "pdf" | "activity" | "image" | "list" | "audio";
  // Display width in px for an image-type activity (unset = CSS default).
  imageWidth?: number;
};

// A button shown under the "What's happening this week" message. href is a
// site page ("/study-tips") or a full website address.
export type SummaryButton = {
  id: string;
  label: string;
  href: string;
};

export type LibraryLink = {
  id: string;
  title: string;
  href: string;
  // Optional per-link picture — when present, it's shown as a clickable
  // button that opens this link (instead of / alongside the plain text).
  image?: string;
  imageWidth?: number;
  // "link" (default, missing = legacy data) -> href is an external URL.
  // "image" -> href is the uploaded image itself (image is set to the same URL).
  // "pdf" -> href is an uploaded PDF.
  resourceType?: "link" | "image" | "pdf";
};

export type Week = {
  number: number;
  title: string;
  unit: string;
  summary: string;
  summaryImage?: string;
  summaryImageWidth?: number;
  summaryImageAlign?: "left" | "center" | "right";
  summaryButtons?: SummaryButton[];
  books: string;
  bookImage?: string;
  bookImageWidth?: number;
  bookImage2?: string;
  bookImage2Width?: number;
  homework: string;
  homeworkImage?: string;
  homeworkImageWidth?: number;
  bonusText: string;
  bonusImage?: string;
  bonusImageWidth?: number;
  libraryText: string;
  libraryImage?: string;
  libraryImageWidth?: number;
  libraryLinks: LibraryLink[];
  // IDs of items from the shared library (lib/library.ts) shown on this week.
  // Missing on older weeks, which fall back to their own libraryLinks' IDs.
  resourceIds?: string[];
  published: boolean;
  extraActivities: ExtraActivity[];
};

const defaultBonusText = "Optional Extra Credit practice, links, videos and PDFs for this week.";

const starterWeeks: Week[] = [
  {
    number: 1,
    title: "Welcome to Grade 5",
    unit: "Getting Started",
    summary:
      "This week we have started our new school year! Please follow this page for more information.",
    books: "Curious Kids 6 — Pupil's Book",
    bookImage: "/images/curious-kids-6.png",
    homework: "No homework information added yet",
    bonusText: defaultBonusText,
    libraryText: "",
    libraryLinks: [{id:"library-1",title:"Grade 5 welcome video",href:"https://example.com/a",resourceType:"link"},{id:"library-2",title:"Classroom rules poster",href:"https://example.com/b.pdf",resourceType:"pdf"}],
    published: true,
    extraActivities: [
      {
        id: "w1-extra-1",
        title: "Wordwall Practice",
        description: "Click below to practice this week's English.",
        href: "https://wordwall.net/resource/97750997?wwmethod=link",
        resourceType: "link"
      }
    ]
  },

  {
    number: 2,
    title: "Week 2",
    unit: "Unit information coming soon",
    summary: "Weekly information will be added here.",
    books: "Book pages coming soon",
    homework: "Homework coming soon",
    bonusText: defaultBonusText,
    libraryText: "",
    libraryLinks: [{id:"library-3",title:"Week 2 word game",href:"https://example.com/c",resourceType:"link"}],
    published: true,
    extraActivities: []
  },

  {
    number: 3,
    title: "Our School Community",
    unit: "School Community",
    summary: "This week we are learning about our school community.",
    books: "Unlock pages 14–18",
    homework: "Workbook page 7",
    bonusText: defaultBonusText,
    libraryText: "",
    libraryLinks: [{id:"library-4",title:"People at our school",href:"https://example.com/d",resourceType:"link"},{id:"library-1",title:"Grade 5 welcome video",href:"https://example.com/a",resourceType:"link"}],
    published: true,
    extraActivities: [
      {
        id: "w3-extra-1",
        title: "YouTube resource",
        description: "Add the YouTube link when it is ready.",
        resourceType: "video"
      },
      {
        id: "w3-extra-2",
        title: "Student PDF",
        description: "Add the PDF resource when it is ready.",
        resourceType: "pdf"
      }
    ]
  }
];

const placeholders: Week[] = Array.from({ length: 38 }, (_, index) => {
  const number = index + 4;

  return {
    number,
    title: `Week ${number}`,
    unit: "Coming soon",
    summary: "Weekly information will be added here.",
    books: "",
    homework: "",
    bonusText: defaultBonusText,
    libraryText: "",
    libraryLinks: [],
    published: false,
    extraActivities: []
  };
});

export const weeks: Week[] = [...starterWeeks, ...placeholders];

export function getWeek(number: number) {
  return weeks.find((week) => week.number === number);
}

// How the school year splits into blocks of weeks (start is a 0-based index
// into the weeks list). Shared by the All Weeks page and the home timeline.
export const TERMS = [
  { start: 0, count: 9, name: "Semester 1" },
  { start: 9, count: 1, name: "Fall Break" },
  { start: 10, count: 9, name: "Semester 1" },
  { start: 19, count: 2, name: "Winter Break" },
  { start: 21, count: 20, name: "Semester 2" }
];

// The highest week number currently published — used to mark the "current"
// week card (bright green) apart from already-published past weeks (muted).
// Pure/client-safe: keep this here rather than lib/getWeeks.ts, which pulls
// in server-only blob/cache code that can't be bundled for client components.
export function getLatestPublishedWeek(weeks: Week[]): number {
  return weeks.reduce((latest, week) => (week.published && week.number > latest ? week.number : latest), 0);
}
