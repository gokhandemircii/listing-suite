"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { type NamedOption } from "@/lib/geo/display";
import {
  featureMatchesQuery,
  groupByCategory,
  humanizeOption,
  unitLabel,
  type CatalogFeature,
  type SelectedFeature,
} from "@/lib/listings/features";
import {
  type ListingFormInput,
  type ListingKind,
  LISTING_KIND_LABELS,
  LISTING_KINDS,
  LISTING_STATUSES,
  listingStatusLabel,
  LOT_UNIT_LABELS,
  LOT_UNITS,
  MAX_LENGTHS,
  PRICE_LABELS,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES,
} from "@/lib/listings/form";
import { formatRoomPattern, parseRoomPattern } from "@/lib/listings/rooms";
import {
  QUALIFIER_KIND_LABELS,
  QUALIFIER_OPTIONS,
  qualifierOptionLabel,
  type QualifierKind,
} from "@/lib/listings/qualifiers";
import { interiorUnit, type UnitPreference } from "@/lib/units/convert";

import {
  createListing,
  updateListing,
  type ListingFormState,
} from "./actions";

const initialState: ListingFormState = { error: null, fieldErrors: {} };

// Width is deliberately not part of the base. Tailwind resolves two width
// utilities on one element by stylesheet order, not by the order they are
// written, so "w-full w-24" rendered a one-digit box at full width.
const fieldBase = "ui-field";

const fieldClass = "ui-field";

/* A form this long needs its sections to read as sections: each one is its
   own panel, so the eye finds "Fiyat" without counting fields. */
const sectionClass = "ui-panel flex flex-col gap-4 p-5 sm:p-6";

const legendClass = "ui-section-title float-left mb-4 w-full";

type FeatureState = {
  checked: boolean;
  numberValue: string;
  optionValue: string;
  /** "" is "not stated", which the copy then says nothing about. */
  qualifiers: Partial<Record<QualifierKind, string>>;
};

type Props = {
  mode: "create" | "edit";
  listingId?: string;
  catalog: readonly CatalogFeature[];
  /**
   * Named and ordered on the server, not here. Intl.DisplayNames answers from
   * whatever ICU the runtime carries, and Node's is not Chrome's: built in the
   * browser, this list disagreed with the one onboarding renders ("Filistin"
   * against "Filistin Bölgeleri") and the two differ again between the server
   * pass and hydration. One source, computed once.
   */
  countries: readonly NamedOption[];
  currencies: readonly NamedOption[];
  unitPreference: UnitPreference;
  initial: ListingFormInput;
  initialFeatures: readonly SelectedFeature[];
};

export function ListingForm({
  mode,
  listingId,
  catalog,
  countries,
  currencies,
  unitPreference,
  initial,
  initialFeatures,
}: Props) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createListing : updateListing,
    initialState,
  );

  const [features, setFeatures] = useState<Record<string, FeatureState>>(() => {
    const seeded: Record<string, FeatureState> = {};
    for (const entry of catalog) {
      const chosen = initialFeatures.find((f) => f.featureId === entry.id);
      seeded[entry.id] = {
        checked: chosen !== undefined,
        numberValue: chosen?.valueNumeric != null ? String(chosen.valueNumeric) : "",
        optionValue: chosen?.valueOption ?? entry.valueOptions?.[0] ?? "",
        qualifiers: { ...(chosen?.qualifiers ?? {}) },
      };
    }
    return seeded;
  });

  const [lotUnit, setLotUnit] = useState(initial.lotUnit);

  /* Bedrooms and total rooms are held here because the "3+1" shortcut writes
     into both of them, and the shortcut in turn shows what they hold. The two
     boxes remain the ones that get submitted. */
  const [beds, setBeds] = useState(initial.beds);
  const [rooms, setRooms] = useState(initial.rooms);
  const [roomPattern, setRoomPattern] = useState(() =>
    formatRoomPattern({ beds: initial.beds, rooms: initial.rooms }),
  );

  function typeRoomPattern(value: string) {
    setRoomPattern(value);
    const read = parseRoomPattern(value);
    if (!read) return;
    setBeds(read.beds);
    setRooms(read.rooms);
  }

  // A hand-typed count re-derives the shortcut, so the two never disagree on
  // screen. An entry that is not a room pattern simply empties it.
  function typeBeds(value: string) {
    setBeds(value);
    setRoomPattern(formatRoomPattern({ beds: value, rooms }));
  }

  function typeRooms(value: string) {
    setRooms(value);
    setRoomPattern(formatRoomPattern({ beds, rooms: value }));
  }

  // What the agent typed into the catalogue's search box. It never removes a
  // checkbox from the form — a hidden checkbox still submits, and an unmounted
  // one would drop a feature the agent had already recorded.
  const [featureQuery, setFeatureQuery] = useState("");

  // Satılık or kiralık. Held in state rather than left to the form, because
  // it renames the price field, decides whether a deposit is asked for at
  // all, and changes what "Satıldı" should say — three things the agent has
  // to see change the moment they pick.
  const [listingKind, setListingKind] = useState<ListingKind>(
    initial.listingKind === "rent" ? "rent" : "sale",
  );
  const isRent = listingKind === "rent";
  const areaUnit = interiorUnit(unitPreference);
  const groups = groupByCategory(catalog);
  const selectedCount = Object.values(features).filter((f) => f.checked).length;

  /* A feature stays on screen if it answers the search or if it is already
     ticked. Hiding a recorded feature because the agent is now looking for
     something else would read as having lost it. */
  const visible = (feature: CatalogFeature) =>
    featureQuery === "" ||
    features[feature.id]?.checked === true ||
    featureMatchesQuery(feature, featureQuery);

  const matchCount =
    featureQuery === ""
      ? 0
      : catalog.filter((feature) => featureMatchesQuery(feature, featureQuery))
          .length;

  const error = (field: string) => state.fieldErrors[field];

  return (
    <form action={formAction} className="flex flex-col gap-10">
      {listingId && <input type="hidden" name="listingId" value={listingId} />}

      <fieldset className={sectionClass}>
        <legend className={legendClass}>Konum</legend>

        <Field label="Açık adres" name="addressLine" error={error("addressLine")}>
          <input
            id="addressLine"
            name="addressLine"
            type="text"
            required
            maxLength={MAX_LENGTHS.addressLine}
            defaultValue={initial.addressLine}
            className={fieldClass}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="İlçe veya şehir" name="locality" error={error("locality")}>
            <input
              id="locality"
              name="locality"
              type="text"
              required
              maxLength={MAX_LENGTHS.locality}
              defaultValue={initial.locality}
              className={fieldClass}
            />
          </Field>

          <Field
            label="İl veya bölge"
            name="adminArea"
            optional
            error={error("adminArea")}
          >
            <input
              id="adminArea"
              name="adminArea"
              type="text"
              maxLength={MAX_LENGTHS.adminArea}
              defaultValue={initial.adminArea}
              className={fieldClass}
            />
          </Field>

          <Field label="Posta kodu" name="postalCode" optional error={error("postalCode")}>
            <input
              id="postalCode"
              name="postalCode"
              type="text"
              maxLength={MAX_LENGTHS.postalCode}
              defaultValue={initial.postalCode}
              className={fieldClass}
            />
          </Field>

          <Field label="Ülke" name="countryCode" error={error("countryCode")}>
            <select
              id="countryCode"
              name="countryCode"
              defaultValue={initial.countryCode}
              className={fieldClass}
            >
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="text-xs text-ink-faint">
          Mülkün bulunduğu ülke — her zaman sizin çalıştığınız ülke olmak
          zorunda değil.
        </p>
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={legendClass}>Mülk bilgileri</legend>

        <Field label="İlan türü" name="listingKind" error={error("listingKind")}>
          <div className="flex gap-2">
            {LISTING_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setListingKind(kind)}
                aria-pressed={listingKind === kind}
                className={
                  listingKind === kind ? "ui-choice ui-choice-on" : "ui-choice"
                }
              >
                {LISTING_KIND_LABELS[kind]}
              </button>
            ))}
          </div>
          <input type="hidden" name="listingKind" value={listingKind} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mülk tipi" name="propertyType" error={error("propertyType")}>
            <select
              id="propertyType"
              name="propertyType"
              defaultValue={initial.propertyType}
              className={fieldClass}
            >
              {PROPERTY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {PROPERTY_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Yapım yılı" name="yearBuilt" optional error={error("yearBuilt")}>
            <input
              id="yearBuilt"
              name="yearBuilt"
              type="text"
              inputMode="numeric"
              maxLength={4}
              defaultValue={initial.yearBuilt}
              className={fieldClass}
            />
          </Field>
        </div>

        <div className="mb-4">
          <label htmlFor="roomPattern" className="ui-label">
            Oda sayısı <span className="ui-optional">(3+1 gibi)</span>
          </label>
          <input
            id="roomPattern"
            type="text"
            inputMode="text"
            maxLength={7}
            placeholder="3+1"
            value={roomPattern}
            onChange={(event) => typeRoomPattern(event.target.value)}
            className={`${fieldClass} sm:w-32`}
          />
          <p className="mt-1.5 text-xs text-ink-faint">
            Kaydedilmeyen bir kısayol: aşağıdaki iki kutuyu doldurur. 3+1
            yazarsanız yatak odası 3, toplam oda 4 olur.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Yatak odası" name="beds" optional error={error("beds")}>
            <input
              id="beds"
              name="beds"
              type="text"
              inputMode="decimal"
              value={beds}
              onChange={(event) => typeBeds(event.target.value)}
              className={fieldClass}
            />
          </Field>

          <Field label="Banyo" name="baths" optional error={error("baths")}>
            <input
              id="baths"
              name="baths"
              type="text"
              inputMode="decimal"
              defaultValue={initial.baths}
              className={fieldClass}
            />
          </Field>

          <Field label="Toplam oda" name="rooms" optional error={error("rooms")}>
            <input
              id="rooms"
              name="rooms"
              type="text"
              inputMode="decimal"
              value={rooms}
              onChange={(event) => typeRooms(event.target.value)}
              className={fieldClass}
            />
          </Field>
        </div>
        <p className="text-xs text-ink-faint">
          Toplam oda, yatak odasının yanında duruyor: birçok pazar oda sayısını
          toplam olarak verir. Sizin pazarınızda hangisi kullanılıyorsa onu doldurun.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={`Brüt alan (${LOT_UNIT_LABELS[areaUnit]})`}
            name="area"
            optional
            error={error("area")}
          >
            <input
              id="area"
              name="area"
              type="text"
              inputMode="decimal"
              defaultValue={initial.area}
              className={fieldClass}
            />
          </Field>

          <Field label="Arsa alanı" name="lot" optional error={error("lot")}>
            <div className="flex gap-2">
              <input
                id="lot"
                name="lot"
                type="text"
                inputMode="decimal"
                defaultValue={initial.lot}
                className={fieldClass}
              />
              <select
                name="lotUnit"
                aria-label="Arsa birimi"
                value={lotUnit}
                onChange={(event) => setLotUnit(event.target.value)}
                className={`${fieldBase} w-32 shrink-0`}
              >
                {LOT_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {LOT_UNIT_LABELS[unit]}
                  </option>
                ))}
              </select>
            </div>
          </Field>
        </div>
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={legendClass}>
          {isRent ? "Kira ve referans" : "Fiyat ve referans"}
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={PRICE_LABELS[listingKind]}
            name="price"
            optional
            error={error("price")}
          >
            <input
              id="price"
              name="price"
              type="text"
              inputMode="decimal"
              defaultValue={initial.price}
              className={fieldClass}
            />
          </Field>

          <Field label="Para birimi" name="currencyCode" error={error("currencyCode")}>
            <select
              id="currencyCode"
              name="currencyCode"
              defaultValue={initial.currencyCode}
              className={fieldClass}
            >
              {currencies.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code} — {currency.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label="Aidat (aylık)"
          name="monthlyDues"
          optional
          hint="Fiyatla aynı para biriminde. Boş bırakırsanız metinlerde aidattan hiç söz edilmez."
          error={error("monthlyDues")}
        >
          <input
            id="monthlyDues"
            name="monthlyDues"
            type="text"
            inputMode="decimal"
            defaultValue={initial.monthlyDues}
            className={fieldClass}
          />
        </Field>

        {/* Only a rental has one, and a field that cannot apply is a field
            that invites a wrong answer. Left blank it stays unrecorded, and
            unrecorded means the copy says nothing about a deposit — not that
            none is wanted (K2). */}
        {isRent && (
          <Field
            label="Depozito"
            name="deposit"
            optional
            hint="Kirayla aynı para biriminde. Boş bırakırsanız metinlerde depozitodan hiç söz edilmez."
            error={error("deposit")}
          >
            <input
              id="deposit"
              name="deposit"
              type="text"
              inputMode="decimal"
              defaultValue={initial.deposit}
              className={fieldClass}
            />
          </Field>
        )}

        <Field
          label="Portal ilan numarası"
          name="portalReference"
          optional
          error={error("portalReference")}
        >
          <input
            id="portalReference"
            name="portalReference"
            type="text"
            maxLength={MAX_LENGTHS.portalReference}
            defaultValue={initial.portalReference}
            className={fieldClass}
          />
        </Field>

        {mode === "edit" && (
          <Field label="Durum" name="status" error={error("status")}>
            <select
              id="status"
              name="status"
              defaultValue={initial.status}
              className={`${fieldClass} sm:w-64`}
            >
              {LISTING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {listingStatusLabel(status, listingKind)}
                </option>
              ))}
            </select>
          </Field>
        )}
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={legendClass}>
          Özellikler{" "}
          <span className="ui-optional">
            ({selectedCount} seçili)
          </span>
        </legend>
        <p className="text-xs text-ink-faint">
          Bu mülk hakkında yazılan her şey, burada işaretlediklerinizden gelir.
          İşaretlemediğiniz hiçbir şey metinde geçmez. Bir özellik nerede olduğunu,
          nereye kadar yayıldığını veya hangi yöne baktığını soruyorsa bunlar isteğe
          bağlıdır: boş bırakırsanız metin o konuda bir şey söylemez.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={featureQuery}
            onChange={(event) => setFeatureQuery(event.target.value)}
            placeholder="Özellik ara — asansör, aidat, bahçe"
            aria-label="Özellik ara"
            className={`${fieldClass} h-10 py-0 sm:w-72`}
          />
          {featureQuery !== "" && (
            <span className="tnum text-xs text-ink-faint">
              {matchCount === 0
                ? "Bu aramaya uyan özellik yok."
                : `${matchCount} özellik bulundu.`}
            </span>
          )}
        </div>

        {groups.map((group) => (
          <details
            key={group.category}
            /* While a search is running the groups that answer it stand open:
               the agent is looking for one checkbox, not for a category. */
            open={
              featureQuery === ""
                ? undefined
                : group.features.some((feature) =>
                    featureMatchesQuery(feature, featureQuery),
                  )
            }
            className="group rounded-lg border border-line bg-ground transition-colors duration-150 hover:border-line-strong"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <span>{group.label}</span>
              <span className="tnum flex items-center gap-2 ui-optional">
                {group.features.filter((f) => features[f.id]?.checked).length} /{" "}
                {group.features.length}
                <svg
                  width="10"
                  height="7"
                  viewBox="0 0 12 8"
                  fill="none"
                  aria-hidden
                  className="transition-transform duration-150 group-open:rotate-180"
                >
                  <path
                    d="M1 1.5 6 6.5l5-5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </summary>

            <div className="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
              {group.features.map((feature) => {
                const current = features[feature.id];
                if (!current) return null;

                return (
                  <div
                    key={feature.id}
                    /* A single class, not `hidden` beside `flex`: which of the
                       two wins would depend on the order Tailwind emitted
                       them in. */
                    className={
                      visible(feature) ? "flex flex-col gap-1.5" : "hidden"
                    }
                  >
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        name={`feature_${feature.id}`}
                        checked={current.checked}
                        onChange={(event) =>
                          setFeatures((all) => ({
                            ...all,
                            [feature.id]: { ...current, checked: event.target.checked },
                          }))
                        }
                        className="ui-check mt-0.5"
                      />
                      <span>{feature.label}</span>
                    </label>

                    {current.checked && feature.valueType === "number" && (
                      <div className="ml-6 flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          name={`feature_${feature.id}_number`}
                          value={current.numberValue}
                          onChange={(event) =>
                            setFeatures((all) => ({
                              ...all,
                              [feature.id]: { ...current, numberValue: event.target.value },
                            }))
                          }
                          className={`${fieldBase} w-24 py-1.5`}
                          aria-label={`${feature.label} değeri`}
                        />
                        <span className="text-xs text-ink-faint">
                          {unitLabel(feature.valueUnit) || "adet"}
                        </span>
                      </div>
                    )}

                    {current.checked && feature.valueType === "enum" && (
                      <select
                        name={`feature_${feature.id}_option`}
                        value={current.optionValue}
                        onChange={(event) =>
                          setFeatures((all) => ({
                            ...all,
                            [feature.id]: { ...current, optionValue: event.target.value },
                          }))
                        }
                        aria-label={`${feature.label} değeri`}
                        className={`${fieldBase} ml-6 w-auto py-1`}
                      >
                        {(feature.valueOptions ?? []).map((option) => (
                          <option key={option} value={option}>
                            {humanizeOption(option)}
                          </option>
                        ))}
                      </select>
                    )}

                    {current.checked && feature.qualifiers.length > 0 && (
                      <div className="ml-6 flex flex-wrap gap-2">
                        {feature.qualifiers.map((kind) => (
                          <label
                            key={kind}
                            className="flex items-center gap-1.5 text-xs text-ink-muted"
                          >
                            {QUALIFIER_KIND_LABELS[kind]}
                            <select
                              name={`feature_${feature.id}_${kind}`}
                              value={current.qualifiers[kind] ?? ""}
                              onChange={(event) =>
                                setFeatures((all) => ({
                                  ...all,
                                  [feature.id]: {
                                    ...current,
                                    qualifiers: {
                                      ...current.qualifiers,
                                      [kind]: event.target.value,
                                    },
                                  },
                                }))
                              }
                              className={`${fieldBase} w-auto py-1 text-xs`}
                            >
                              <option value="">Belirtilmedi</option>
                              {QUALIFIER_OPTIONS[kind].map((option) => (
                                <option key={option} value={option}>
                                  {qualifierOptionLabel(option)}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    )}

                    {error(`feature_${feature.id}`) && (
                      <p className="ml-6 text-xs text-danger">
                        {error(`feature_${feature.id}`)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        ))}
      </fieldset>

      {state.error && (
        <p role="alert" className="ui-error">
          {state.error}
        </p>
      )}

      {/* A form this tall puts the save control off-screen for most of the
          time it is being filled in. It follows instead. */}
      <div className="sticky bottom-0 z-10 -mx-6 -mb-8 flex items-center gap-2 border-t border-line bg-ground/92 px-6 py-4 backdrop-blur-sm">
        <button
          type="submit"
          disabled={pending}
          className={`btn-primary${pending ? " is-busy" : ""}`}
        >
          {mode === "create" ? "İlanı oluştur" : "Değişiklikleri kaydet"}
        </button>
        <Link href="/listings" className="btn-quiet">
          Vazgeç
        </Link>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  optional,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  optional?: boolean;
  /** One line under the input. For a field whose blank state means something. */
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={name} className="ui-label">
        {label}
        {optional && (
          <span className="ui-optional">
            {" "}
            (isteğe bağlı)
          </span>
        )}
      </label>
      {children}
      {hint && (
        <p className="text-xs text-ink-faint">{hint}</p>
      )}
      {error && (
        <p className="text-xs text-danger">{error}</p>
      )}
    </div>
  );
}
