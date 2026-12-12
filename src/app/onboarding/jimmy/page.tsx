// 匯入卡片元件（default export）和資料型別（named export）
import ProfileCard, { type OnboardingInfo } from "@/app/ui/onboarding/profile-card";

// 後端 API 網址：API Gateway 網域 + stage（local-dev）+ route（/onboarding/jimmy）
const ONBOARDING_API_URL =
  "https://vp3kpmiqga.execute-api.us-west-2.amazonaws.com/local-dev/onboarding/jimmy";

// 向後端拿自我介紹資料，回傳的格式是 OnboardingInfo
async function getOnboardingInfo(): Promise<OnboardingInfo> {
  // cache: "no-store"：不使用 Next.js 快取，每次都拿最新資料
  const response = await fetch(ONBOARDING_API_URL, { cache: "no-store" });

  // fetch 遇到 404、500 不會自己報錯，所以要手動檢查
  if (!response.ok) {
    throw new Error(`Failed to fetch onboarding info: ${response.status}`);
  }

  // 把 JSON 字串轉成物件
  return response.json();
}

// /onboarding/jimmy 頁面
// async 元件 = Server Component：在伺服器上先拿好資料，再把完整 HTML 送給瀏覽器
export default async function Page() {
  // 1. 拿資料
  const info = await getOnboardingInfo();

  // 2. 把資料用 props 交給 ProfileCard 畫出來（外層讓卡片置中）
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-gray-100 to-gray-200 px-6 py-16">
      <ProfileCard info={info} />
    </main>
  );
}
