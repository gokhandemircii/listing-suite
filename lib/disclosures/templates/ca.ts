import { labelled, lines, type DisclosureTemplate } from "./types";

export const ca: DisclosureTemplate = {
  countryCode: "CA",
  fields: [
    {
      key: "brokerage_name",
      label: "Brokerage name",
      required: true,
      maxLength: 120,
    },
    {
      key: "registration_number",
      label: "Your registration or licence number",
      hint: "Regulators differ by province — use whatever yours issues.",
      required: true,
      maxLength: 60,
    },
  ],
  compose: (v) =>
    lines(v.brokerage_name, labelled("Registration #", v.registration_number)),
};
