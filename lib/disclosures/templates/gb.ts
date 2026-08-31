import { labelled, lines, type DisclosureTemplate } from "./types";

export const gb: DisclosureTemplate = {
  countryCode: "GB",
  fields: [
    {
      key: "agency_name",
      label: "Agency name",
      hint: "As you trade, including any trading-as name.",
      required: true,
      maxLength: 120,
    },
    {
      key: "redress_scheme",
      label: "Redress scheme",
      hint: "The scheme your agency belongs to.",
      required: true,
      defaultValue: "The Property Ombudsman",
      maxLength: 120,
    },
    {
      key: "company_number",
      label: "Company number",
      required: false,
      maxLength: 40,
    },
  ],
  compose: (v) =>
    lines(
      v.agency_name,
      labelled("Company no. ", v.company_number),
      labelled("Member of ", v.redress_scheme),
    ),
};
