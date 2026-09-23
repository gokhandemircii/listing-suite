"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { COUNTRIES } from "@/lib/geo/countries";
import {
  groupByCategory,
  humanizeOption,
  unitLabel,
  type CatalogFeature,
  type SelectedFeature,
} from "@/lib/listings/features";
import {
  type ListingFormInput,
  LISTING_STATUS_LABELS,
  LISTING_STATUSES,
  LOT_UNIT_LABELS,
  LOT_UNITS,
  MAX_LENGTHS,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES,
} from "@/lib/listings/form";
import {
  QUALIFIER_KIND_LABELS,
  QUALIFIER_OPTIONS,
  qualifierOptionLabel,
  type QualifierKind,
} from "@/lib/listings/qualifiers";
import { CURRENCIES } from "@/lib/money/currencies";
import { interiorUnit, type UnitPreference } from "@/lib/units/convert";

import {
  createListing,
  updateListing,
  type ListingFormState,
} from "./actions";

const initialState: ListingFormState = { error: null, fieldErrors: {} };

const fieldClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm " +
  "outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50";

const sectionClass = "flex flex-col gap-4";

const legendClass = "mb-1 text-sm font-semibold";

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
  unitPreference: UnitPreference;
  initial: ListingFormInput;
  initialFeatures: readonly SelectedFeature[];
};

export function ListingForm({
  mode,
  listingId,
  catalog,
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
  const areaUnit = interiorUnit(unitPreference);
  const groups = groupByCategory(catalog);
  const selectedCount = Object.values(features).filter((f) => f.checked).length;

  const error = (field: string) => state.fieldErrors[field];

  return (
    <form action={formAction} className="flex flex-col gap-10">
      {listingId && <input type="hidden" name="listingId" value={listingId} />}

      <fieldset className={sectionClass}>
        <legend className={legendClass}>Where it is</legend>

        <Field label="Street address" name="addressLine" error={error("addressLine")}>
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
          <Field label="City or town" name="locality" error={error("locality")}>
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
            label="State, province or region"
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

          <Field label="Postal code" name="postalCode" optional error={error("postalCode")}>
            <input
              id="postalCode"
              name="postalCode"
              type="text"
              maxLength={MAX_LENGTHS.postalCode}
              defaultValue={initial.postalCode}
              className={fieldClass}
            />
          </Field>

          <Field label="Country" name="countryCode" error={error("countryCode")}>
            <select
              id="countryCode"
              name="countryCode"
              defaultValue={initial.countryCode}
              className={fieldClass}
            >
              {COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="text-xs text-black/60 dark:text-white/50">
          The country the property is in, which is not always the country you
          work in.
        </p>
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={legendClass}>What it is</legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Property type" name="propertyType" error={error("propertyType")}>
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

          <Field label="Year built" name="yearBuilt" optional error={error("yearBuilt")}>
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

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Bedrooms" name="beds" optional error={error("beds")}>
            <input
              id="beds"
              name="beds"
              type="text"
              inputMode="decimal"
              defaultValue={initial.beds}
              className={fieldClass}
            />
          </Field>

          <Field label="Bathrooms" name="baths" optional error={error("baths")}>
            <input
              id="baths"
              name="baths"
              type="text"
              inputMode="decimal"
              defaultValue={initial.baths}
              className={fieldClass}
            />
          </Field>

          <Field label="Rooms" name="rooms" optional error={error("rooms")}>
            <input
              id="rooms"
              name="rooms"
              type="text"
              inputMode="decimal"
              defaultValue={initial.rooms}
              className={fieldClass}
            />
          </Field>
        </div>
        <p className="text-xs text-black/60 dark:text-white/50">
          Rooms sits next to bedrooms because plenty of markets quote a total
          room count instead. Fill in whichever your market uses.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={`Interior area (${LOT_UNIT_LABELS[areaUnit]})`}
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

          <Field label="Lot size" name="lot" optional error={error("lot")}>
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
                aria-label="Lot unit"
                value={lotUnit}
                onChange={(event) => setLotUnit(event.target.value)}
                className={`${fieldClass} w-32 shrink-0`}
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
        <legend className={legendClass}>Price and reference</legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price" name="price" optional error={error("price")}>
            <input
              id="price"
              name="price"
              type="text"
              inputMode="decimal"
              defaultValue={initial.price}
              className={fieldClass}
            />
          </Field>

          <Field label="Currency" name="currencyCode" error={error("currencyCode")}>
            <select
              id="currencyCode"
              name="currencyCode"
              defaultValue={initial.currencyCode}
              className={fieldClass}
            >
              {CURRENCIES.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code} — {currency.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label="Portal or MLS reference"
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
          <Field label="Status" name="status" error={error("status")}>
            <select
              id="status"
              name="status"
              defaultValue={initial.status}
              className={`${fieldClass} sm:w-64`}
            >
              {LISTING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {LISTING_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </Field>
        )}
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={legendClass}>
          Features{" "}
          <span className="font-normal text-black/60 dark:text-white/50">
            ({selectedCount} selected)
          </span>
        </legend>
        <p className="text-xs text-black/60 dark:text-white/50">
          Everything written about this property comes from what you tick here.
          Anything left unticked will not appear in the copy. Where a feature
          asks where it is, how far it goes or which way it faces, those are
          optional: leave them blank and the copy will not say.
        </p>

        {groups.map((group) => (
          <details
            key={group.category}
            className="rounded-md border border-black/10 dark:border-white/15"
          >
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
              {group.label}
              <span className="ml-2 font-normal text-black/60 dark:text-white/50">
                {group.features.filter((f) => features[f.id]?.checked).length} of{" "}
                {group.features.length}
              </span>
            </summary>

            <div className="grid gap-3 border-t border-black/10 p-4 sm:grid-cols-2 dark:border-white/15">
              {group.features.map((feature) => {
                const current = features[feature.id];
                if (!current) return null;

                return (
                  <div key={feature.id} className="flex flex-col gap-1.5">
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
                        className="mt-0.5"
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
                          className={`${fieldClass} w-24 py-1`}
                          aria-label={`${feature.label} value`}
                        />
                        <span className="text-xs text-black/60 dark:text-white/50">
                          {unitLabel(feature.valueUnit)}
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
                        aria-label={`${feature.label} value`}
                        className={`${fieldClass} ml-6 w-auto py-1`}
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
                            className="flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60"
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
                              className={`${fieldClass} w-auto py-1 text-xs`}
                            >
                              <option value="">Not stated</option>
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
                      <p className="ml-6 text-xs text-red-600 dark:text-red-400">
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
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {pending ? "Saving…" : mode === "create" ? "Create listing" : "Save changes"}
        </button>
        <Link href="/listings" className="text-sm underline underline-offset-4">
          Cancel
        </Link>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  optional,
  error,
  children,
}: {
  label: string;
  name: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
        {optional && (
          <span className="font-normal text-black/60 dark:text-white/50">
            {" "}
            (optional)
          </span>
        )}
      </label>
      {children}
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
