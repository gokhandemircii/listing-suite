import { labelled, lines, type DisclosureTemplate } from "./types";

export const ca: DisclosureTemplate = {
  countryCode: "CA",
  fields: [
    {
      key: "brokerage_name",
      label: "Ofis adı (brokerage)",
      required: true,
      maxLength: 120,
    },
    {
      key: "registration_number",
      label: "Kayıt ya da lisans numaranız",
      hint: "Düzenleyici kurum eyalete göre değişir; sizinkinin verdiği numarayı yazın.",
      required: true,
      maxLength: 60,
    },
  ],
  compose: (v) =>
    lines(v.brokerage_name, labelled("Registration #", v.registration_number)),
};
