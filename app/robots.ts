import type { MetadataRoute } from "next";

// 검색 로봇이 API를 훑어 스토어 조회가 늘지 않게 막아요.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" } };
}
