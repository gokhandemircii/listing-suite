import { labelled, lines, type DisclosureTemplate } from "./types";

export const us: DisclosureTemplate = {
  countryCode: "US",
  fields: [
    {
      key: "brokerage_name",
      label: "Ofis adı (brokerage)",
      required: true,
      maxLength: 120,
    },
    {
      key: "license_number",
      label: "Lisans numaranız",
      required: true,
      maxLength: 60,
    },
    {
      key: "brokerage_license_number",
      label: "Ofisin lisans numarası",
      hint: "Yayımlamıyorsanız boş bırakın.",
      required: false,
      maxLength: 60,
    },
    {
      key: "equal_housing",
      label: "Kapanış satırı",
      hint: "Değiştirin ya da silin — bu satır bizim değil, sizin ifadeniz.",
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
