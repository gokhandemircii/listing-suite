import { COUNTRIES } from "@/lib/geo/countries";
import { countryOptions } from "@/lib/geo/display";
import Link from "next/link";

import { WaitlistForm } from "./waitlist-form";

export const metadata = {
  title: "Bekleme listesi",
  description: "Listing Suite kapalı betada. Bir e-posta adresi bırakın.",
};

export default function WaitlistPage() {
  return (
    <>
      <h1 className="mb-2 ui-title">
        Bekleme listesine katılın
      </h1>
      <p className="ui-sub mb-6">
        Listing Suite kapalı betada, bu yüzden hesap açmak için davet kodu gerekiyor.
        Adresinizi bırakın, yer açıldığında size bir kod gönderelim.
      </p>

      <WaitlistForm countries={countryOptions(COUNTRIES)} />

      <p className="ui-sub mt-6">
        Kodunuz zaten var mı?{" "}
        <Link href="/signup" className="ui-link">
          Hesabınızı oluşturun
        </Link>
      </p>
    </>
  );
}
