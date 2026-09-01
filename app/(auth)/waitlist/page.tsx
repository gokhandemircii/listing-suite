import Link from "next/link";

import { WaitlistForm } from "./waitlist-form";

export const metadata = {
  title: "Waitlist",
  description: "Listing Suite is in a closed beta. Leave an address.",
};

export default function WaitlistPage() {
  return (
    <>
      <h1 className="mb-2 text-xl font-semibold tracking-tight">
        Join the waitlist
      </h1>
      <p className="mb-6 text-sm text-black/60 dark:text-white/60">
        Listing Suite is in a closed beta, so an account needs an invite code.
        Leave your address and we will send you one when there is room.
      </p>

      <WaitlistForm />

      <p className="mt-6 text-sm text-black/60 dark:text-white/60">
        Have a code already?{" "}
        <Link href="/signup" className="underline underline-offset-4">
          Create your account
        </Link>
      </p>
    </>
  );
}
