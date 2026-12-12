type OnboardingResponse = {
  name: string;
  nickname: string;
  role: string;
  team: string;
  introduction: string;
  skills: string[];
  hobbies: string[];
};

const ONBOARDING_API_URL =
  "https://npivkp1lu0.execute-api.us-west-2.amazonaws.com/local-dev/onboarding/yc";

async function fetchOnboarding(): Promise<OnboardingResponse> {
  const response = await fetch(ONBOARDING_API_URL, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

function TagList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {items.map(item => (
          <li
            key={item}
            className="rounded-full bg-sky-50 px-4 py-1 text-sm font-medium text-sky-700"
          >
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function OnboardingYcPage() {
  let data: OnboardingResponse | null = null;
  let errorMessage: string | null = null;

  try {
    data = await fetchOnboarding();
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Unknown error.";
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 md:px-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {errorMessage || !data ? (
          <section className="rounded-3xl border border-red-200 bg-red-50 p-8 text-red-700">
            <h1 className="text-xl font-semibold">Failed to load onboarding data</h1>
            <p className="mt-2 text-sm">{errorMessage}</p>
          </section>
        ) : (
          <>
            <header className="rounded-3xl bg-gradient-to-br from-sky-900 via-sky-800 to-slate-900 p-8 text-white shadow-lg">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-200">
                {data.team} · {data.role}
              </p>
              <h1 className="mt-4 text-4xl font-semibold">{data.name}</h1>
              <p className="mt-1 text-lg text-sky-100">aka {data.nickname}</p>
              <p className="mt-6 text-lg leading-relaxed text-slate-100">{data.introduction}</p>
            </header>

            <div className="grid gap-6 md:grid-cols-2">
              <TagList title="Skills" items={data.skills} />
              <TagList title="Hobbies" items={data.hobbies} />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
