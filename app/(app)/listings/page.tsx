export const metadata = { title: "Listings" };

// Placeholder. The real list arrives with the listings CRUD task in Phase 1.
export default function ListingsPage() {
  return (
    <main className="p-6">
      <h1 className="text-xl font-semibold tracking-tight">Listings</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        You have no listings yet.
      </p>
    </main>
  );
}
