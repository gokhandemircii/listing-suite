import { labelled, lines, type DisclosureTemplate } from "./types";

export const nz: DisclosureTemplate = {
  countryCode: "NZ",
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
      required: false,
      maxLength: 60,
    },
    {
      key: "licence_statement",
      label: "Lisans satırı",
      hint: "Değiştirin ya da silin — bu satır bizim değil, sizin ifadeniz.",
      required: false,
      defaultValue: "Licensed under the Real Estate Agents Act 2008",
      maxLength: 160,
    },
  ],
  compose: (v) =>
    lines(
      v.agency_name,
      labelled("Licence no. ", v.licence_number),
      v.licence_statement,
    ),
};
