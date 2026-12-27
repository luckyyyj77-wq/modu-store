export type StoreApp = {
  id: string;
  name: string;
  developer: string;
  icon: string | null;
  score: number | null;
  ratingCount: number | null;
  price: string;
  url: string;
};

export type SearchResponse = {
  query: string;
  ios: StoreApp[];
  android: StoreApp[];
  errors: {
    ios: string | null;
    android: string | null;
  };
};

export type Store = "ios" | "android";

// GET /api/app 응답: 비교 화면에 쓰는 앱 한 개의 상세 정보
export type AppDetail = {
  store: Store;
  id: string;
  name: string;
  developer: string;
  score: number | null;
  ratingCount: number | null;
  price: string;
  version: string | null; // null이면 스토어가 버전을 하나로 밝히지 않은 것
  updatedAt: string | null; // ISO 8601
  genre: string | null;
  minOs: string | null;
  installs: string | null; // App Store는 설치 수를 공개하지 않아 항상 null
  releaseNotes: string | null;
  screenshots: string[];
  url: string;
};

// GET /api/suggest 응답: 검색창 자동완성
export type SuggestResponse = {
  suggestions: string[];
};
