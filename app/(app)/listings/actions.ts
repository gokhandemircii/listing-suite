"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  isListingStatus,
  parseListingForm,
  type ListingFormInput,
} from "@/lib/listings/form";
import { readQualifierInputs, toQualifierKinds } from "@/lib/listings/qualifiers";
import { buildListingSlug, randomSlugSuffix } from "@/lib/listings/slug";
import { PHOTO_BUCKET } from "@/lib/photos/upload-limits";
import { createClient } from "@/lib/supabase/server";
import type { UnitPreference } from "@/lib/units/convert";

export type ListingFormState = {
  error: string | null;
  fieldErrors: Readonly<Record<string, string>>;
};

const EMPTY_FIELD_ERRORS: Readonly<Record<string, string>> = {};

/**
 * Boundary check only: every field arrives as a string of a sane length
 * (section 8). What the strings MEAN — is that a real currency, does that area
 * convert, does that price have too many decimals — is decided in
 * /lib/listings/form.ts, where it can be tested without a database.
 */
const rawSchema = z.object({
  countryCode: z.string().max(8),
  adminArea: z.string().max(500),
  locality: z.string().max(500),
  postalCode: z.string().max(100),
  addressLine: z.string().max(1000),
  propertyType: z.string().max(32),
  listingKind: z.string().max(16),
  beds: z.string().max(16),
  baths: z.string().max(16),
  rooms: z.string().max(16),
  area: z.string().max(32),
  lot: z.string().max(32),
  lotUnit: z.string().max(16),
  yearBuilt: z.string().max(8),
  price: z.string().max(32),
  monthlyDues: z.string().max(32),
  deposit: z.string().max(32),
  currencyCode: z.string().max(8),
  portalReference: z.string().max(200),
  status: z.string().max(16),
});

function readForm(formData: FormData): unknown {
  const fields: Record<string, string> = {};
  for (const key of Object.keys(rawSchema.shape)) {
    fields[key] = String(formData.get(key) ?? "");
  }
  return fields;
}

/**
 * The parsed fields, typed as the form input rather than cast to it.
 *
 * This used to be `raw.data as ListingFormInput` at both call sites, and the
 * cast is what let a field be added to the form and to the parser while this
 * whitelist never learned to read it: the parser then called .trim() on
 * undefined and the whole action threw. An annotation fails to compile
 * instead, which is the point — rawSchema and ListingFormInput have to agree.
 */
function formFields(data: z.infer<typeof rawSchema>): ListingFormInput {
  return data;
}

type CatalogEntry = {
  id: string;
  label: string;
  value_type: string;
  value_options: string[] | null;
  qualifiers: string[];
};

type FeatureRow = {
  listing_id: string;
  feature_id: string;
  value_numeric: number | null;
  value_option: string | null;
  extent: string | null;
  position: string | null;
  orientation: string | null;
};

/**
 * Reads the selected features from the form against the catalog rather than
 * against what was posted. An input someone adds by hand names a feature id
 * that is not in this list, and is therefore never looked at — the same shape
 * the disclosure form uses for template fields.
 */
function readFeatures(
  formData: FormData,
  catalog: readonly CatalogEntry[],
  listingId: string,
): { rows: FeatureRow[]; errors: Record<string, string> } {
  const rows: FeatureRow[] = [];
  const errors: Record<string, string> = {};

  const get = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : null;
  };

  for (const entry of catalog) {
    if (formData.get(`feature_${entry.id}`) !== "on") continue;

    let valueNumeric: number | null = null;
    let valueOption: string | null = null;

    if (entry.value_type === "number") {
      const raw = String(formData.get(`feature_${entry.id}_number`) ?? "").trim();
      if (!/^\d+(\.\d+)?$/.test(raw)) {
        errors[`feature_${entry.id}`] = `${entry.label} için bir sayı girin.`;
        continue;
      }
      valueNumeric = Number(raw);
    } else if (entry.value_type === "enum") {
      const raw = String(formData.get(`feature_${entry.id}_option`) ?? "").trim();
      if (!entry.value_options?.includes(raw)) {
        errors[`feature_${entry.id}`] = `${entry.label} için listedeki seçeneklerden birini seçin.`;
        continue;
      }
      valueOption = raw;
    }

    // Optional, and only the kinds the catalog allows for this feature. The
    // trigger in 0017 refuses the rest anyway; reading them here means the
    // agent sees which field was wrong instead of a failed save.
    const { qualifiers, invalid } = readQualifierInputs(
      get,
      entry.id,
      toQualifierKinds(entry.qualifiers),
    );
    if (invalid.length > 0) {
      errors[`feature_${entry.id}`] = `${entry.label} için listedeki seçeneklerden birini seçin.`;
      continue;
    }

    rows.push({
      listing_id: listingId,
      feature_id: entry.id,
      value_numeric: valueNumeric,
      value_option: valueOption,
      extent: qualifiers.extent ?? null,
      position: qualifiers.position ?? null,
      orientation: qualifiers.orientation ?? null,
    });
  }

  return { rows, errors };
}

/**
 * Writes the chosen set and removes what is no longer chosen, in that order.
 * If the second step fails the listing keeps a feature too many, which is
 * visible and fixable; doing it the other way round could leave a listing with
 * none of its features and no sign of why.
 */
async function writeFeatures(
  supabase: Awaited<ReturnType<typeof createClient>>,
  listingId: string,
  rows: readonly FeatureRow[],
): Promise<boolean> {
  if (rows.length > 0) {
    const { error } = await supabase
      .from("listing_features")
      .upsert([...rows], { onConflict: "listing_id,feature_id" });
    if (error) return false;
  }

  const keep = new Set(rows.map((row) => row.feature_id));

  const { data: stored, error: readError } = await supabase
    .from("listing_features")
    .select("feature_id")
    .eq("listing_id", listingId);
  if (readError) return false;

  const remove = (stored ?? [])
    .map((row) => row.feature_id)
    .filter((id) => !keep.has(id));

  if (remove.length === 0) return true;

  const { error } = await supabase
    .from("listing_features")
    .delete()
    .eq("listing_id", listingId)
    .in("feature_id", remove);

  return !error;
}

async function loadContext() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") return null;

  const [{ data: agent }, { data: catalog }] = await Promise.all([
    supabase
      .from("agents")
      .select("unit_preference")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("feature_catalog")
      .select("id, label, value_type, value_options, qualifiers")
      .eq("active", true),
  ]);

  if (!agent) return null;

  return {
    supabase,
    userId,
    unitPreference: (agent.unit_preference === "imperial"
      ? "imperial"
      : "metric") as UnitPreference,
    catalog: (catalog ?? []) as CatalogEntry[],
  };
}

export async function createListing(
  _previous: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  const context = await loadContext();
  if (!context) {
    return { error: "Oturumunuzun süresi doldu. Tekrar giriş yapın.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  const raw = rawSchema.safeParse(readForm(formData));
  if (!raw.success) {
    return { error: "Girdiğiniz bilgileri kontrol edin.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  // A new listing is always a draft. Status is changed from the listing page,
  // deliberately, rather than being something to get wrong while typing.
  const parsed = parseListingForm(
    { ...formFields(raw.data), status: "draft" },
    { unitPreference: context.unitPreference },
  );
  if (!parsed.ok) {
    return { error: "Bazı alanları gözden geçirmeniz gerekiyor.", fieldErrors: parsed.errors };
  }

  let listingId: string | null = null;

  // The suffix makes collisions vanishingly unlikely, but the unique index is
  // the thing that decides. Retry rather than pretend it cannot happen.
  for (let attempt = 0; attempt < 3 && listingId === null; attempt++) {
    const slug = buildListingSlug(
      {
        addressLine: parsed.values.address_line,
        locality: parsed.values.locality,
        propertyType: parsed.values.property_type,
      },
      randomSlugSuffix(),
    );

    const { data, error } = await context.supabase
      .from("listings")
      .insert({ ...parsed.values, agent_id: context.userId, slug })
      .select("id")
      .single();

    if (data) {
      listingId = data.id;
    } else if (error?.code !== "23505") {
      return { error: "İlan kaydedilemedi. Tekrar deneyin.", fieldErrors: EMPTY_FIELD_ERRORS };
    }
  }

  if (listingId === null) {
    return { error: "İlan kaydedilemedi. Tekrar deneyin.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  const features = readFeatures(formData, context.catalog, listingId);
  if (Object.keys(features.errors).length > 0) {
    // The listing exists; the agent lands on it and fixes the feature there.
    revalidatePath("/listings");
    redirect(`/listings/${listingId}`);
  }

  await writeFeatures(context.supabase, listingId, features.rows);

  revalidatePath("/listings");
  redirect(`/listings/${listingId}`);
}

export async function updateListing(
  _previous: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  const context = await loadContext();
  if (!context) {
    return { error: "Oturumunuzun süresi doldu. Tekrar giriş yapın.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  const listingId = String(formData.get("listingId") ?? "");
  if (listingId === "") {
    return { error: "İlan bulunamadı.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  const raw = rawSchema.safeParse(readForm(formData));
  if (!raw.success) {
    return { error: "Girdiğiniz bilgileri kontrol edin.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  const parsed = parseListingForm(formFields(raw.data), {
    unitPreference: context.unitPreference,
  });
  if (!parsed.ok) {
    return { error: "Bazı alanları gözden geçirmeniz gerekiyor.", fieldErrors: parsed.errors };
  }

  const features = readFeatures(formData, context.catalog, listingId);
  if (Object.keys(features.errors).length > 0) {
    return { error: "Bazı özellikler için değer girilmesi gerekiyor.", fieldErrors: features.errors };
  }

  /* The status is not written here. It is a lifecycle action, not a field of
     the description, and it has its own control on the listing page — if both
     wrote it, an agent who marked a listing sold and then corrected a typo
     would publish it again without being told. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- dropped on purpose
  const { status: _status, ...describedBy } = parsed.values;

  // The slug is not touched. A listing that has been shared keeps its address
  // even when the street name is corrected (A16.4).
  const { error } = await context.supabase
    .from("listings")
    .update(describedBy)
    .eq("id", listingId);

  if (error) {
    return { error: "İlan kaydedilemedi. Tekrar deneyin.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  if (!(await writeFeatures(context.supabase, listingId, features.rows))) {
    return { error: "İlan kaydedildi ama özellikleri kaydedilemedi. Tekrar deneyin.", fieldErrors: EMPTY_FIELD_ERRORS };
  }

  revalidatePath("/listings");
  revalidatePath(`/listings/${listingId}`);
  return { error: null, fieldErrors: EMPTY_FIELD_ERRORS };
}

export async function deleteListing(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const listingId = String(formData.get("listingId") ?? "");
  if (!z.uuid().safeParse(listingId).success) redirect("/listings");

  // RLS decides whether this row belongs to the caller; there is no ownership
  // check to forget here. The returned rows say whether anything was deleted.
  const { data: deleted } = await supabase
    .from("listings")
    .delete()
    .eq("id", listingId)
    .select("id");

  // The rows cascade; files in storage do not. The privacy notice promises
  // that deleting a listing deletes its photographs, and the pre-launch audit
  // found them left behind in the bucket. Only once the row is really gone,
  // and only inside the caller's own folder for this listing — the storage
  // policy would refuse anything else anyway.
  if (deleted && deleted.length > 0) {
    await removeListingFiles(supabase, `${userId}/${listingId}`);
  }

  revalidatePath("/listings");
  redirect("/listings");
}

/** Every file under a listing's folder, in pages, then all of them at once. */
async function removeListingFiles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  folder: string,
): Promise<void> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += STORAGE_PAGE) {
    const { data, error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .list(folder, { limit: STORAGE_PAGE, offset });
    if (error || !data || data.length === 0) break;
    paths.push(...data.map((file) => `${folder}/${file.name}`));
    if (data.length < STORAGE_PAGE) break;
  }

  if (paths.length === 0) return;

  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  if (error) {
    // The listing is gone either way; what is left is a file nobody can reach
    // through the app. Logged so it can be cleaned up, not surfaced.
    console.error(`[listings] could not remove files under ${folder}: ${error.message}`);
  }
}

const STORAGE_PAGE = 100;

/**
 * A second listing in the same building.
 *
 * Turkish agents take a whole block at a time, and the flats differ by a floor
 * number and a room count. Copying the row and its features turns twenty
 * minutes of retyping into one edit.
 *
 * What is NOT copied, and why:
 *
 * - Photographs. They are of a different flat. A copy would carry the wrong
 *   front exterior (K5) and, worse, the staging answers of another property
 *   (K6) — a question that exists precisely so it cannot be inherited.
 * - Outputs and their reviews. A text written about one flat is not a draft
 *   of the text about another; a review record pointing at copy that was
 *   never checked against this listing would be a false record (K4, K11).
 * - The slug. The page address is minted once per listing (A16.4).
 *
 * The copy lands as a draft whatever the original was, because a listing with
 * someone else's address on it must not be publishable by accident.
 */
export async function duplicateListing(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const sourceId = String(formData.get("listingId") ?? "");
  if (sourceId === "") redirect("/listings");

  // RLS limits this to the caller's own rows, so someone else's listing comes
  // back empty and reads as not found.
  const { data: source } = await supabase
    .from("listings")
    .select(
      "country_code, admin_area, locality, postal_code, address_line, property_type, listing_kind, beds, baths, rooms, area_sqm, lot_sqm, year_built, price_minor_units, monthly_dues_minor_units, deposit_minor_units, currency_code, description_limit",
    )
    .eq("id", sourceId)
    .maybeSingle();

  if (!source) redirect("/listings");

  let listingId: string | null = null;

  for (let attempt = 0; attempt < 3 && listingId === null; attempt++) {
    const slug = buildListingSlug(
      {
        addressLine: source.address_line,
        locality: source.locality,
        propertyType: source.property_type,
      },
      randomSlugSuffix(),
    );

    const { data, error } = await supabase
      .from("listings")
      .insert({
        ...source,
        agent_id: userId,
        slug,
        status: "draft",
        // Not copied: this is a different unit, and carrying the old number
        // would point two listings at one portal advert.
        portal_reference: null,
      })
      .select("id")
      .single();

    if (data) {
      listingId = data.id;
    } else if (error?.code !== "23505") {
      redirect(`/listings/${sourceId}`);
    }
  }

  if (listingId === null) redirect(`/listings/${sourceId}`);

  const { data: features } = await supabase
    .from("listing_features")
    .select("feature_id, value_numeric, value_option, extent, position, orientation")
    .eq("listing_id", sourceId);

  if (features && features.length > 0) {
    await supabase
      .from("listing_features")
      .insert(features.map((row) => ({ ...row, listing_id: listingId })));
  }

  revalidatePath("/listings");
  redirect(`/listings/${listingId}`);
}

/**
 * Moves a listing between draft, published, under offer and sold.
 *
 * Its own action, because marking a property sold used to mean re-submitting
 * the whole edit form: every field re-validated, every feature re-written,
 * and a failure anywhere else between the agent and the one word they wanted
 * to change. The form no longer writes the status at all.
 *
 * What this changes is public. 'draft' hides the property page, 'active' is
 * the only status search engines are allowed to index, and the other two put
 * a band across the page (A16.4) — so the control says so rather than looking
 * like a label.
 */
export async function setListingStatus(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const listingId = String(formData.get("listingId") ?? "");
  if (!z.uuid().safeParse(listingId).success) redirect("/listings");

  const status = String(formData.get("status") ?? "");
  if (!isListingStatus(status)) redirect(`/listings/${listingId}`);

  // RLS narrows this to the caller's own rows; agent_id is belt and braces.
  await supabase
    .from("listings")
    .update({ status })
    .eq("id", listingId)
    .eq("agent_id", userId);

  revalidatePath("/listings");
  revalidatePath(`/listings/${listingId}`);
}
