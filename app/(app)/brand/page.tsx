import { redirect } from "next/navigation";

import { BRAND_BUCKET } from "@/lib/brand/assets";
import { DEFAULT_BRAND_FONT, isBrandFont } from "@/lib/brand/colors";
import { createClient } from "@/lib/supabase/server";

import { BrandForm } from "./brand-form";

export const metadata = { title: "Marka" };

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Long enough to fill in the form and save, short enough that a URL copied out
 * of the page stops working quickly. The bucket is private; a signed URL is
 * the only way an image reaches the browser.
 */
const SIGNED_URL_TTL_SECONDS = 600;

async function signedUrl(
  supabase: ServerClient,
  path: string | null | undefined,
): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage
    .from(BRAND_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  return data?.signedUrl ?? null;
}

export default async function BrandPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const [{ data: agent }, { data: kit }] = await Promise.all([
    supabase.from("agents").select("full_name").eq("id", userId).maybeSingle(),
    supabase
      .from("brand_kits")
      .select(
        "logo_path, headshot_path, primary_color, secondary_color, font_choice",
      )
      .eq("agent_id", userId)
      .maybeSingle(),
  ]);

  if (!agent) redirect("/onboarding");

  const [logoUrl, headshotUrl] = await Promise.all([
    signedUrl(supabase, kit?.logo_path),
    signedUrl(supabase, kit?.headshot_path),
  ]);

  // font_choice is a constrained text column, so the database cannot hold a
  // value outside the list. Narrowing rather than casting keeps that true even
  // if the constraint is ever widened without this page being updated.
  const font = isBrandFont(kit?.font_choice)
    ? kit.font_choice
    : DEFAULT_BRAND_FONT;

  return (
    <main className="mx-auto w-full max-w-xl p-6">
      <h1 className="text-xl font-semibold tracking-tight">Marka</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Logonuz, vesikalık fotoğrafınız ve renkleriniz. Bunlar broşürde, mülk
        sayfasında ve pazarlama foto setinde kullanılır — portal setinde asla.
      </p>

      <div className="mt-8">
        <BrandForm
          agentName={agent.full_name}
          initialPrimaryColor={kit?.primary_color ?? ""}
          initialSecondaryColor={kit?.secondary_color ?? ""}
          initialFont={font}
          logoUrl={logoUrl}
          headshotUrl={headshotUrl}
        />
      </div>
    </main>
  );
}
