// Next.js 內建的圖片元件：會自動壓縮圖片、先佔好版面位置
import Image from "next/image";

// API 回傳資料的格式（前後端的「合約」），export 讓 page.tsx 也能使用
export type OnboardingInfo = {
  name: string;
  nickname: string;
  role: string;
  team: string;
  hobbies: string[]; // 字串陣列
};

// 這個元件要收的 props：只有一個 info，格式是 OnboardingInfo
type ProfileCardProps = {
  info: OnboardingInfo;
};

// 自我介紹卡片元件：只負責「把資料畫出來」，資料由 page.tsx 傳進來
// { info } 是解構寫法，等於 const info = props.info
export default function ProfileCard({ info }: ProfileCardProps) {
  return (
    <section className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-lg">
      {/* 上方的漸層橫幅 */}
      <div className="h-28 bg-gradient-to-r from-sky-900 via-sky-700 to-sky-500" />

      {/* -mt-12：往上移，讓大頭照壓在橫幅上 */}
      <div className="-mt-12 flex flex-col items-center px-8 pb-8 text-center">
        {/* 大頭照：圖片放在 public/avatar/，所以路徑從 /avatar 開始 */}
        <Image
          src="/avatar/jimmy.jpg"
          alt={`${info.name} avatar`}
          width={96}
          height={96}
          className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-md"
        />

        {/* 名字與暱稱：{ } 裡面放 JS 的值 */}
        <h1 className="mt-4 text-3xl font-bold text-sky-950">{info.name}</h1>
        <p className="mt-1 text-lg text-gray-500">a.k.a. {info.nickname}</p>

        {/* Role 和 Team 兩張小卡片，grid-cols-2 讓它們並排 */}
        <div className="mt-6 grid w-full grid-cols-2 gap-4">
          <div className="rounded-xl bg-sky-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">Role</p>
            <p className="mt-1 text-base font-medium text-gray-800">{info.role}</p>
          </div>
          <div className="rounded-xl bg-sky-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">Team</p>
            <p className="mt-1 text-base font-medium text-gray-800">{info.team}</p>
          </div>
        </div>

        {/* 興趣：用 map 把陣列的每一項變成一個 tag */}
        <div className="mt-6 w-full text-left">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">Hobbies</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {info.hobbies.map(hobby => (
              // key：React 用來辨認列表中的每一項，必須是唯一值
              <li
                key={hobby}
                className="rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-800"
              >
                {hobby}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
