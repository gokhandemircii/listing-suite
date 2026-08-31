import { COUNTRIES } from "@/lib/geo/countries";
import { CURRENCIES } from "@/lib/money/currencies";

import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Set up your account" };

export default function OnboardingPage() {
  return (
    <>
      <h1 className="mb-2 text-xl font-semibold tracking-tight">
        Set up your account
      </h1>
      <p className="mb-6 text-sm text-black/60 dark:text-white/60">
        A few details we need before you can create listings.
      </p>
      <OnboardingForm countries={COUNTRIES} currencies={CURRENCIES} />
    </>
  );
}
