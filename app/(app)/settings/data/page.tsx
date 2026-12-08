import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Verilerim" };

/**
 * Where the agent takes their own data away.
 *
 * K3 applies here harder than anywhere else: a page about data rights is
 * exactly where a claim of conformity with a named statute wants to be
 * written. It says what the file contains and nothing about any law — and the
 * repo-wide grep in lib/legal/content.test.ts does not read comments, so even
 * naming the forbidden phrase here to warn about it fails the build. It
 * caught this very paragraph.
 */
export default async function DataSettingsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const [{ data: agent }, { count: listingCount }] = await Promise.all([
    supabase.from("agents").select("id").eq("id", userId).maybeSingle(),
    supabase.from("listings").select("id", { count: "exact", head: true }),
  ]);

  if (!agent) redirect("/onboarding");

  return (
    <main className="ui-page">
      <h1 className="ui-title">Verilerim</h1>
      <p className="ui-sub mt-2 max-w-prose">
        Girdiğiniz her şeyin bir kopyasını tek dosya olarak indirin. Kendi
        arşiviniz için de, başka bir yere taşımak için de.
      </p>

      <div className="ui-panel mt-8 max-w-lg">
        <p className="text-sm">
          {listingCount === null
            ? "İlanlarınız, özellikleri, fotoğraf bilgileri ve yazılmış bütün metinler."
            : listingCount === 0
              ? "Henüz ilanınız yok; dosya yalnız profilinizi içerir."
              : `${listingCount} ilan, özellikleri, fotoğraf bilgileri ve yazılmış bütün metinler.`}
        </p>

        <ul className="ui-sub mt-3 list-disc space-y-1 pl-5 text-xs">
          <li>Profiliniz ve zorunlu bilgi bloğunuz.</li>
          <li>
            Her ilan, işaretlediğiniz özellikler ve girdiğiniz değerlerle.
          </li>
          <li>
            Her çıktının bütün sürümleri — elle düzenlediğiniz hâller ve
            İngilizce çevirileri dahil.
          </li>
          <li>
            Fotoğrafların kendisi değil, bilgileri. Fotoğrafları ilan
            sayfasından set set indiriyorsunuz; aynı dosyaya koymak onu yüz
            megabaytlara çıkarırdı.
          </li>
        </ul>

        {/* A plain link, not a fetch: the browser writes the file to disk and
            the cookie travels with the request. */}
        <a
          href="/api/export/data"
          download
          className="btn-primary mt-5 inline-block"
        >
          JSON olarak indir
        </a>
      </div>

      <p className="ui-sub mt-6 max-w-prose text-xs">
        Hesabınızı ve verilerinizi silmek isterseniz ilanlarınızı tek tek
        silebilirsiniz; bir ilanı sildiğinizde o ilana ait metinler ve
        fotoğraflar da birlikte gider.
      </p>
    </main>
  );
}
