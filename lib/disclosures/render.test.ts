import { describe, expect, it } from "vitest";

import { missingRequiredFields, renderDisclosure } from "./render";
import { templateFor } from "./templates";

describe("renderDisclosure — templates", () => {
  it("composes the US block", () => {
    expect(
      renderDisclosure({
        mode: "template",
        countryCode: "US",
        values: {
          brokerage_name: "Cedar & Vine Realty",
          license_number: "SA-661204",
          brokerage_license_number: "",
          equal_housing: "Equal Housing Opportunity",
        },
      }),
    ).toBe(
      "Cedar & Vine Realty\nLicense #SA-661204\nEqual Housing Opportunity",
    );
  });

  it("leaves no gap where an optional field was skipped", () => {
    const block = renderDisclosure({
      mode: "template",
      countryCode: "GB",
      values: {
        agency_name: "Harrow & Blake",
        redress_scheme: "The Property Ombudsman",
        company_number: "",
      },
    });

    expect(block).toBe("Harrow & Blake\nMember of The Property Ombudsman");
    expect(block).not.toContain("\n\n");
  });

  it("keeps the optional field when it is filled", () => {
    expect(
      renderDisclosure({
        mode: "template",
        countryCode: "GB",
        values: {
          agency_name: "Harrow & Blake",
          redress_scheme: "Property Redress Scheme",
          company_number: "09182736",
        },
      }),
    ).toBe(
      "Harrow & Blake\nCompany no. 09182736\nMember of Property Redress Scheme",
    );
  });

  it("drops a cleared conventional line rather than printing a bare prefix", () => {
    // The agent is allowed to clear "Equal Housing Opportunity" — the wording is
    // theirs (K3). Clearing it must not leave an empty line behind.
    expect(
      renderDisclosure({
        mode: "template",
        countryCode: "US",
        values: {
          brokerage_name: "Cedar & Vine Realty",
          license_number: "SA-661204",
          brokerage_license_number: "",
          equal_housing: "",
        },
      }),
    ).toBe("Cedar & Vine Realty\nLicense #SA-661204");
  });

  it("returns empty for a country with no template", () => {
    expect(
      renderDisclosure({ mode: "template", countryCode: "TR", values: {} }),
    ).toBe("");
  });
});

describe("renderDisclosure — free text", () => {
  it("collapses runs of blank lines and trims edges", () => {
    // This block is concatenated into generated copy and pasted into portals,
    // so stray whitespace travels into every output the agent publishes.
    expect(
      renderDisclosure({
        mode: "free_text",
        text: "\n\n  Anadolu Emlak  \n\n\n\n  Yetki No 34/1188  \n\n",
      }),
    ).toBe("Anadolu Emlak\n\nYetki No 34/1188");
  });

  it("keeps a single deliberate blank line", () => {
    expect(
      renderDisclosure({ mode: "free_text", text: "One\n\nTwo" }),
    ).toBe("One\n\nTwo");
  });
});

describe("missingRequiredFields", () => {
  it("names the required fields left empty", () => {
    expect(
      missingRequiredFields("US", {
        brokerage_name: "",
        license_number: "   ",
      }),
    ).toEqual(["Ofis adı (brokerage)", "Lisans numaranız"]);
  });

  it("ignores optional fields", () => {
    expect(
      missingRequiredFields("US", {
        brokerage_name: "Cedar & Vine Realty",
        license_number: "SA-661204",
      }),
    ).toEqual([]);
  });

  it("reports nothing for a country with no template", () => {
    expect(missingRequiredFields("DE", {})).toEqual([]);
  });
});

describe("template registry", () => {
  it("covers Turkey and the six markets decided in A16.2", () => {
    // TR is the market (A16.11) and was the last country still typing its
    // block by hand; the six from A16.2 stay, because a template costs
    // nothing to keep and the schema never assumed one country.
    for (const code of ["TR", "US", "GB", "CA", "AU", "IE", "NZ"]) {
      expect(templateFor(code), code).toBeDefined();
    }
    expect(templateFor("DE")).toBeUndefined();
  });

  it("gives every template at least one required field", () => {
    // A template with nothing required could produce an empty block, and K7
    // has no empty state — generation refuses to start without one.
    for (const code of ["TR", "US", "GB", "CA", "AU", "IE", "NZ"]) {
      const template = templateFor(code);
      expect(template?.fields.some((field) => field.required), code).toBe(true);
    }
  });
});
