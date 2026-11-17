import { labelled, lines, type DisclosureTemplate } from "./types";

export const ie: DisclosureTemplate = {
  countryCode: "IE",
  fields: [
    {
      key: "agency_name",
      label: "Acente adı",
      required: true,
      maxLength: 120,
    },
    {
      key: "psra_licence_number",
      label: "PSRA lisans numarası",
      required: true,
      maxLength: 60,
    },
  ],
  compose: (v) =>
    lines(v.agency_name, labelled("PSRA Licence No. ", v.psra_licence_number)),
};
