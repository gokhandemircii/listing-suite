import { countryOptions, currencyOptions } from "@/lib/geo/display";
import { COUNTRIES } from "@/lib/geo/countries";
import { CURRENCIES } from "@/lib/money/currencies";

import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Hesabınızı kurun" };

export default function OnboardingPage() {
  return (
    <>
      <h1 className="mb-2 text-xl font-semibold tracking-tight">
        Hesabınızı kurun
      </h1>
      <p className="mb-6 text-sm text-black/60 dark:text-white/60">
        İlan oluşturmaya başlamadan önce birkaç bilgiye ihtiyacımız var.
      </p>
      {/* Named and ordered in Turkish at render time; the generated lists stay
          English and canonical (section 8). */}
      <OnboardingForm
        countries={countryOptions(COUNTRIES)}
        currencies={currencyOptions(CURRENCIES)}
      />
    </>
  );
}
