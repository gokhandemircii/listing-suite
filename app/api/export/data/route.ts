import { createClient } from "@/lib/supabase/server";

/**
 * Everything one agent has typed into the product, as one JSON file.
 *
 * The privacy notice tells the agent they may obtain a copy of their data,
 * and until now obtaining it meant asking us. This is the copy: their
 * profile, their listings with the features recorded against them, the
 * photograph metadata and every written output including superseded versions.
 *
 * Authorisation is RLS, not a check written here. Every query runs as the
 * signed-in agent, so another agent's rows simply do not come back and there
 * is no ownership test to forget.
 *
 * Deliberately not in this file:
 *
 * - The photograph bytes. They are the reason an export would be hundreds of
 *   megabytes, they are already downloadable per set (section 7.4), and a
 *   signed URL inside a file that is kept for months would be a dead link
 *   that looks like data loss. The storage path is here instead.
 * - The standards reviews. They are our record of how a text came to be, not
 *   a thing the agent wrote, and they are append-only evidence (K4) rather
 *   than a document. The outputs themselves are all here.
 *
 * A static route beside the dynamic [type] one, which wins over it in Next's
 * matching: this export has no single listing to take a parameter for.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") {
    return new Response("Unauthorized", { status: 401 });
  }

  const [
    { data: agent },
    { data: disclosure },
    { data: listings },
    { data: features },
    { data: catalog },
    { data: photos },
    { data: assets },
  ] = await Promise.all([
    supabase
      .from("agents")
      .select(
        "full_name, country_code, currency_code, unit_preference, phone, default_description_limit, created_at",
      )
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("agent_disclosures")
      .select("template_country, fields, free_text, rendered_block, updated_at")
      .eq("agent_id", userId)
      .maybeSingle(),
    supabase.from("listings").select("*").order("created_at"),
    supabase.from("listing_features").select("*"),
    supabase.from("feature_catalog").select("id, slug, label"),
    supabase
      .from("listing_photos")
      .select(
        "id, listing_id, storage_path, sort_order, is_front_exterior, third_party_virtually_staged, room_label, created_at",
      ),
    supabase
      .from("assets")
      .select("listing_id, type, language, version, source, content, created_at")
      .order("version"),
  ]);

  if (!agent) return new Response("Profil bulunamadı", { status: 404 });

  // The catalogue is read once and turned into slugs, because a feature row
  // carrying only a uuid says nothing to whoever opens this file later.
  const slugs = new Map(
    (catalog ?? []).map((row) => [row.id, { slug: row.slug, label: row.label }]),
  );

  const payload = {
    exported_at: new Date().toISOString(),
    /* What produced the file, so a copy kept for a year can be read against
       the shape it had then rather than the shape we have now. */
    format: "listing-suite/agent-export/1",
    agent,
    disclosure: disclosure ?? null,
    listings: (listings ?? []).map((listing) => ({
      ...listing,
      features: (features ?? [])
        .filter((row) => row.listing_id === listing.id)
        .map((row) => ({
          slug: slugs.get(row.feature_id)?.slug ?? null,
          label: slugs.get(row.feature_id)?.label ?? null,
          value_numeric: row.value_numeric,
          value_option: row.value_option,
          extent: row.extent,
          position: row.position,
          orientation: row.orientation,
        })),
      photos: (photos ?? []).filter((row) => row.listing_id === listing.id),
      outputs: (assets ?? []).filter((row) => row.listing_id === listing.id),
    })),
  };

  const stamp = new Date().toISOString().slice(0, 10);

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="listing-suite-${stamp}.json"`,
      // Never a shared cache: this is one agent's data behind a cookie.
      "cache-control": "no-store",
    },
  });
}
