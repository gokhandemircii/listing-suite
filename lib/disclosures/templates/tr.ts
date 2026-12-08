import { labelled, lines, type DisclosureTemplate } from "./types";

/**
 * Turkey. A form, not a statement of law (K7, K3).
 *
 * The product is Turkish and Turkey is the market (A16.11), so the one country
 * whose agents all use the product was the one still typing its block by hand.
 * This asks for what a Turkish listing carries under the agent's name and
 * prints it; it does not say those fields are required of anyone, and it makes
 * no claim that a filled block satisfies any rule.
 *
 * Yetki belgesi numarası is optional on purpose. An agent who holds one almost
 * always prints it, but a template that refuses to save without it would be
 * this product deciding who may publish — which is exactly the judgement K3
 * keeps it out of. The free-text block has always been the fallback and still
 * is.
 */
export const tr: DisclosureTemplate = {
  countryCode: "TR",
  fields: [
    {
      key: "trade_name",
      label: "Ticaret unvanı",
      hint: "İlanın altında görünecek firma adı.",
      required: true,
      maxLength: 160,
    },
    {
      key: "authorisation_number",
      label: "Yetki belgesi numarası",
      hint: "Varsa yazın; boş bırakılabilir.",
      required: false,
      maxLength: 60,
    },
    {
      key: "mersis_number",
      label: "MERSİS numarası",
      required: false,
      maxLength: 40,
    },
    {
      key: "contact_line",
      label: "İletişim",
      hint: "Telefon, e-posta ya da adres — nasıl yazmak isterseniz.",
      required: false,
      maxLength: 200,
    },
  ],
  compose: (v) =>
    lines(
      v.trade_name,
      labelled("Yetki Belgesi No: ", v.authorisation_number),
      labelled("MERSİS No: ", v.mersis_number),
      v.contact_line,
    ),
};
