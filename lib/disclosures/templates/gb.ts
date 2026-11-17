import { labelled, lines, type DisclosureTemplate } from "./types";

export const gb: DisclosureTemplate = {
  countryCode: "GB",
  fields: [
    {
      key: "agency_name",
      label: "Acente adı",
      hint: "Ticarette kullandığınız ad; varsa “trading as” adıyla birlikte.",
      required: true,
      maxLength: 120,
    },
    {
      key: "redress_scheme",
      label: "Şikâyet kurumu (redress scheme)",
      hint: "Acentenizin üye olduğu kurum.",
      required: true,
      defaultValue: "The Property Ombudsman",
      maxLength: 120,
    },
    {
      key: "company_number",
      label: "Şirket numarası",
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
