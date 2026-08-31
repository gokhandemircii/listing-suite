import { labelled, lines, type DisclosureTemplate } from "./types";

export const us: DisclosureTemplate = {
  countryCode: "US",
  fields: [
    {
      key: "brokerage_name",
      label: "Brokerage name",
      required: true,
      maxLength: 120,
    },
    {
      key: "license_number",
      label: "Your license number",
      required: true,
      maxLength: 60,
    },
    {
      key: "brokerage_license_number",
      label: "Brokerage license number",
      hint: "Leave blank if you do not publish it.",
      required: false,
      maxLength: 60,
    },
    {
      key: "equal_housing",
      label: "Closing line",
      hint: "Edit or clear it — this is your wording, not ours.",
      required: false,
      defaultValue: "Equal Housing Opportunity",
      maxLength: 120,
    },
  ],
  compose: (v) =>
    lines(
      v.brokerage_name,
      labelled("License #", v.license_number),
      labelled("Brokerage license #", v.brokerage_license_number),
      v.equal_housing,
    ),
};
