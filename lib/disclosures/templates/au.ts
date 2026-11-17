import { labelled, lines, type DisclosureTemplate } from "./types";

export const au: DisclosureTemplate = {
  countryCode: "AU",
  fields: [
    {
      key: "agency_name",
      label: "Acente adı",
      required: true,
      maxLength: 120,
    },
    {
      key: "licence_number",
      label: "Lisans numarası",
      required: true,
      maxLength: 60,
    },
  ],
  compose: (v) => lines(v.agency_name, labelled("Licence no. ", v.licence_number)),
};
