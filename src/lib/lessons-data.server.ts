// SERVER-ONLY lesson catalog. The video URLs never reach unauthenticated
// or free users; they are only emitted through `getPremiumLesson` below
// after the premium guard passes.
export type LessonRecord = {
  id: string;
  title: string;
  module: string;
  videoUrl: string;
};

export const LESSON_CATALOG: Record<string, LessonRecord> = {
  l1: {
    id: "l1",
    title: "Funções: introdução e domínio",
    module: "Matemática · Módulo 3",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  },
};

export const DEFAULT_LESSON_ID = "l1";
