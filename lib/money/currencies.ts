/**
 * GENERATED — do not edit by hand.
 *
 * ISO 4217 currency codes.
 * Produced from Node's ICU data, filtered to remove aggregates (European
 * Union, Eurozone), sub-territories whose parent already has a code (Canary
 * Islands, Ceuta & Melilla), and withdrawn codes that ICU still resolves to a
 * successor name. That last group matters: leaving them in would put two codes
 * for the same place in one dropdown (AN and CW both render "Curaçao"), which
 * silently forks the K7 disclosure template lookup.
 *
 * 162 entries.
 */

export type Currency = { readonly code: string; readonly name: string };

export const CURRENCIES: readonly Currency[] = [
  {
    "code": "AFN",
    "name": "Afghan Afghani"
  },
  {
    "code": "ALL",
    "name": "Albanian Lek"
  },
  {
    "code": "DZD",
    "name": "Algerian Dinar"
  },
  {
    "code": "AOA",
    "name": "Angolan Kwanza"
  },
  {
    "code": "ARS",
    "name": "Argentine Peso"
  },
  {
    "code": "AMD",
    "name": "Armenian Dram"
  },
  {
    "code": "AWG",
    "name": "Aruban Florin"
  },
  {
    "code": "AUD",
    "name": "Australian Dollar"
  },
  {
    "code": "AZN",
    "name": "Azerbaijani Manat"
  },
  {
    "code": "BSD",
    "name": "Bahamian Dollar"
  },
  {
    "code": "BHD",
    "name": "Bahraini Dinar"
  },
  {
    "code": "BDT",
    "name": "Bangladeshi Taka"
  },
  {
    "code": "BBD",
    "name": "Barbadian Dollar"
  },
  {
    "code": "BYN",
    "name": "Belarusian Ruble"
  },
  {
    "code": "BZD",
    "name": "Belize Dollar"
  },
  {
    "code": "BMD",
    "name": "Bermudan Dollar"
  },
  {
    "code": "BTN",
    "name": "Bhutanese Ngultrum"
  },
  {
    "code": "BOB",
    "name": "Bolivian Boliviano"
  },
  {
    "code": "BAM",
    "name": "Bosnia-Herzegovina Convertible Mark"
  },
  {
    "code": "BWP",
    "name": "Botswanan Pula"
  },
  {
    "code": "BRL",
    "name": "Brazilian Real"
  },
  {
    "code": "GBP",
    "name": "British Pound"
  },
  {
    "code": "BND",
    "name": "Brunei Dollar"
  },
  {
    "code": "BGN",
    "name": "Bulgarian Lev"
  },
  {
    "code": "BIF",
    "name": "Burundian Franc"
  },
  {
    "code": "KHR",
    "name": "Cambodian Riel"
  },
  {
    "code": "CAD",
    "name": "Canadian Dollar"
  },
  {
    "code": "CVE",
    "name": "Cape Verdean Escudo"
  },
  {
    "code": "XCG",
    "name": "Caribbean guilder"
  },
  {
    "code": "KYD",
    "name": "Cayman Islands Dollar"
  },
  {
    "code": "XAF",
    "name": "Central African CFA Franc"
  },
  {
    "code": "XPF",
    "name": "CFP Franc"
  },
  {
    "code": "CLP",
    "name": "Chilean Peso"
  },
  {
    "code": "CNY",
    "name": "Chinese Yuan"
  },
  {
    "code": "COP",
    "name": "Colombian Peso"
  },
  {
    "code": "KMF",
    "name": "Comorian Franc"
  },
  {
    "code": "CDF",
    "name": "Congolese Franc"
  },
  {
    "code": "CRC",
    "name": "Costa Rican Colón"
  },
  {
    "code": "HRK",
    "name": "Croatian Kuna"
  },
  {
    "code": "CUC",
    "name": "Cuban Convertible Peso"
  },
  {
    "code": "CUP",
    "name": "Cuban Peso"
  },
  {
    "code": "CZK",
    "name": "Czech Koruna"
  },
  {
    "code": "DKK",
    "name": "Danish Krone"
  },
  {
    "code": "DJF",
    "name": "Djiboutian Franc"
  },
  {
    "code": "DOP",
    "name": "Dominican Peso"
  },
  {
    "code": "XCD",
    "name": "East Caribbean Dollar"
  },
  {
    "code": "EGP",
    "name": "Egyptian Pound"
  },
  {
    "code": "ERN",
    "name": "Eritrean Nakfa"
  },
  {
    "code": "ETB",
    "name": "Ethiopian Birr"
  },
  {
    "code": "EUR",
    "name": "Euro"
  },
  {
    "code": "FKP",
    "name": "Falkland Islands Pound"
  },
  {
    "code": "FJD",
    "name": "Fijian Dollar"
  },
  {
    "code": "GMD",
    "name": "Gambian Dalasi"
  },
  {
    "code": "GEL",
    "name": "Georgian Lari"
  },
  {
    "code": "GHS",
    "name": "Ghanaian Cedi"
  },
  {
    "code": "GIP",
    "name": "Gibraltar Pound"
  },
  {
    "code": "GTQ",
    "name": "Guatemalan Quetzal"
  },
  {
    "code": "GNF",
    "name": "Guinean Franc"
  },
  {
    "code": "GYD",
    "name": "Guyanaese Dollar"
  },
  {
    "code": "HTG",
    "name": "Haitian Gourde"
  },
  {
    "code": "HNL",
    "name": "Honduran Lempira"
  },
  {
    "code": "HKD",
    "name": "Hong Kong Dollar"
  },
  {
    "code": "HUF",
    "name": "Hungarian Forint"
  },
  {
    "code": "ISK",
    "name": "Icelandic Króna"
  },
  {
    "code": "INR",
    "name": "Indian Rupee"
  },
  {
    "code": "IDR",
    "name": "Indonesian Rupiah"
  },
  {
    "code": "IRR",
    "name": "Iranian Rial"
  },
  {
    "code": "IQD",
    "name": "Iraqi Dinar"
  },
  {
    "code": "ILS",
    "name": "Israeli New Shekel"
  },
  {
    "code": "JMD",
    "name": "Jamaican Dollar"
  },
  {
    "code": "JPY",
    "name": "Japanese Yen"
  },
  {
    "code": "JOD",
    "name": "Jordanian Dinar"
  },
  {
    "code": "KZT",
    "name": "Kazakhstani Tenge"
  },
  {
    "code": "KES",
    "name": "Kenyan Shilling"
  },
  {
    "code": "KWD",
    "name": "Kuwaiti Dinar"
  },
  {
    "code": "KGS",
    "name": "Kyrgyz Som"
  },
  {
    "code": "LAK",
    "name": "Laotian Kip"
  },
  {
    "code": "LBP",
    "name": "Lebanese Pound"
  },
  {
    "code": "LSL",
    "name": "Lesotho Loti"
  },
  {
    "code": "LRD",
    "name": "Liberian Dollar"
  },
  {
    "code": "LYD",
    "name": "Libyan Dinar"
  },
  {
    "code": "MOP",
    "name": "Macanese Pataca"
  },
  {
    "code": "MKD",
    "name": "Macedonian Denar"
  },
  {
    "code": "MGA",
    "name": "Malagasy Ariary"
  },
  {
    "code": "MWK",
    "name": "Malawian Kwacha"
  },
  {
    "code": "MYR",
    "name": "Malaysian Ringgit"
  },
  {
    "code": "MVR",
    "name": "Maldivian Rufiyaa"
  },
  {
    "code": "MRU",
    "name": "Mauritanian Ouguiya"
  },
  {
    "code": "MUR",
    "name": "Mauritian Rupee"
  },
  {
    "code": "MXN",
    "name": "Mexican Peso"
  },
  {
    "code": "MDL",
    "name": "Moldovan Leu"
  },
  {
    "code": "MNT",
    "name": "Mongolian Tugrik"
  },
  {
    "code": "MAD",
    "name": "Moroccan Dirham"
  },
  {
    "code": "MZN",
    "name": "Mozambican Metical"
  },
  {
    "code": "MMK",
    "name": "Myanmar Kyat"
  },
  {
    "code": "NAD",
    "name": "Namibian Dollar"
  },
  {
    "code": "NPR",
    "name": "Nepalese Rupee"
  },
  {
    "code": "ANG",
    "name": "Netherlands Antillean Guilder"
  },
  {
    "code": "TWD",
    "name": "New Taiwan Dollar"
  },
  {
    "code": "NZD",
    "name": "New Zealand Dollar"
  },
  {
    "code": "NIO",
    "name": "Nicaraguan Córdoba"
  },
  {
    "code": "NGN",
    "name": "Nigerian Naira"
  },
  {
    "code": "KPW",
    "name": "North Korean Won"
  },
  {
    "code": "NOK",
    "name": "Norwegian Krone"
  },
  {
    "code": "OMR",
    "name": "Omani Rial"
  },
  {
    "code": "PKR",
    "name": "Pakistani Rupee"
  },
  {
    "code": "PAB",
    "name": "Panamanian Balboa"
  },
  {
    "code": "PGK",
    "name": "Papua New Guinean Kina"
  },
  {
    "code": "PYG",
    "name": "Paraguayan Guarani"
  },
  {
    "code": "PEN",
    "name": "Peruvian Sol"
  },
  {
    "code": "PHP",
    "name": "Philippine Peso"
  },
  {
    "code": "PLN",
    "name": "Polish Zloty"
  },
  {
    "code": "QAR",
    "name": "Qatari Riyal"
  },
  {
    "code": "RON",
    "name": "Romanian Leu"
  },
  {
    "code": "RUB",
    "name": "Russian Ruble"
  },
  {
    "code": "RWF",
    "name": "Rwandan Franc"
  },
  {
    "code": "SVC",
    "name": "Salvadoran Colón"
  },
  {
    "code": "WST",
    "name": "Samoan Tala"
  },
  {
    "code": "STN",
    "name": "São Tomé & Príncipe Dobra"
  },
  {
    "code": "SAR",
    "name": "Saudi Riyal"
  },
  {
    "code": "RSD",
    "name": "Serbian Dinar"
  },
  {
    "code": "SCR",
    "name": "Seychellois Rupee"
  },
  {
    "code": "SLE",
    "name": "Sierra Leonean Leone"
  },
  {
    "code": "SLL",
    "name": "Sierra Leonean Leone (1964—2022)"
  },
  {
    "code": "SGD",
    "name": "Singapore Dollar"
  },
  {
    "code": "SBD",
    "name": "Solomon Islands Dollar"
  },
  {
    "code": "SOS",
    "name": "Somali Shilling"
  },
  {
    "code": "ZAR",
    "name": "South African Rand"
  },
  {
    "code": "KRW",
    "name": "South Korean Won"
  },
  {
    "code": "SSP",
    "name": "South Sudanese Pound"
  },
  {
    "code": "XDR",
    "name": "Special Drawing Rights"
  },
  {
    "code": "LKR",
    "name": "Sri Lankan Rupee"
  },
  {
    "code": "SHP",
    "name": "St. Helena Pound"
  },
  {
    "code": "XSU",
    "name": "Sucre"
  },
  {
    "code": "SDG",
    "name": "Sudanese Pound"
  },
  {
    "code": "SRD",
    "name": "Surinamese Dollar"
  },
  {
    "code": "SZL",
    "name": "Swazi Lilangeni"
  },
  {
    "code": "SEK",
    "name": "Swedish Krona"
  },
  {
    "code": "CHF",
    "name": "Swiss Franc"
  },
  {
    "code": "SYP",
    "name": "Syrian Pound"
  },
  {
    "code": "TJS",
    "name": "Tajikistani Somoni"
  },
  {
    "code": "TZS",
    "name": "Tanzanian Shilling"
  },
  {
    "code": "THB",
    "name": "Thai Baht"
  },
  {
    "code": "TOP",
    "name": "Tongan Paʻanga"
  },
  {
    "code": "TTD",
    "name": "Trinidad & Tobago Dollar"
  },
  {
    "code": "TND",
    "name": "Tunisian Dinar"
  },
  {
    "code": "TRY",
    "name": "Turkish Lira"
  },
  {
    "code": "TMT",
    "name": "Turkmenistani Manat"
  },
  {
    "code": "UGX",
    "name": "Ugandan Shilling"
  },
  {
    "code": "UAH",
    "name": "Ukrainian Hryvnia"
  },
  {
    "code": "AED",
    "name": "United Arab Emirates Dirham"
  },
  {
    "code": "UYU",
    "name": "Uruguayan Peso"
  },
  {
    "code": "USD",
    "name": "US Dollar"
  },
  {
    "code": "UZS",
    "name": "Uzbekistani Som"
  },
  {
    "code": "VUV",
    "name": "Vanuatu Vatu"
  },
  {
    "code": "VES",
    "name": "Venezuelan Bolívar"
  },
  {
    "code": "VND",
    "name": "Vietnamese Dong"
  },
  {
    "code": "XOF",
    "name": "West African CFA Franc"
  },
  {
    "code": "YER",
    "name": "Yemeni Rial"
  },
  {
    "code": "ZMW",
    "name": "Zambian Kwacha"
  },
  {
    "code": "ZWL",
    "name": "Zimbabwean Dollar (2009–2024)"
  },
  {
    "code": "ZWG",
    "name": "Zimbabwean Gold"
  }
] as const;

export const CURRENCY_CODES: ReadonlySet<string> = new Set(CURRENCIES.map((c) => c.code));
