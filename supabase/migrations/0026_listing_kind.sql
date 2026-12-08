-- Sale or rent, and the one figure that only a rental has.
--
-- The product has written for sale listings since the first migration: there
-- was no column saying otherwise, and the prompts say "satılıktır" because
-- nothing ever told them another case existed. In Turkey that is half a
-- market, and it is the half the writing standard was built for — the phrases
-- section 6.2 exists to catch ("bayan kiracı", "öğrenciye verilmez", "bekâra
-- verilmez", "çocuklu aile kabul edilmiyor") are rental phrases almost
-- without exception. The golden set's violation half is written in a language
-- the product could not list.
--
-- Additive, like 0022: every existing row is a sale and says so by default,
-- no column is dropped, and nothing already stored becomes invalid.

-- Kind --------------------------------------------------------------------------
--
-- Two values, not an open text field: it decides what price_minor_units means,
-- and a reader that cannot enumerate the cases cannot be sure it has handled
-- them. 'sale' is the default because that is what every row already is — a
-- backfill of a guess would be worse than a default that is the recorded truth
-- (every listing was entered through a form that only offered sale).

alter table public.listings
  add column listing_kind text not null default 'sale'
    check (listing_kind in ('sale', 'rent'));

comment on column public.listings.listing_kind is
  'sale = satılık, rent = kiralık. Decides what price_minor_units means: the asking price, or the monthly rent.';

-- What the price column means ---------------------------------------------------
--
-- A rental's monthly rent is stored in price_minor_units, the same column, in
-- the same canonical form (section 5: integer minor units, listing's own
-- currency, no float). There is no second column.
--
-- The alternative — rent_minor_units alongside price_minor_units — would put
-- two money columns in front of every reader and make each one decide which
-- applies, forever, including the flyer, the public page, the verifier and
-- every future query. One column whose meaning is named by listing_kind is a
-- question answered once. The cost is that the column's name is now slightly
-- wrong for half the rows, which a comment fixes and a schema change does not.

comment on column public.listings.price_minor_units is
  'The asking price when listing_kind = ''sale'', the monthly rent when it is ''rent''. Minor units of currency_code (section 5). Null means not recorded.';

-- Deposit -----------------------------------------------------------------------
--
-- Depozito. A Turkish rental states it next to the rent and a tenant treats it
-- as the cost of moving in. Same shape as aidat in 0022: minor units of the
-- listing's own currency, nullable, and null is not zero.
--
-- The null/zero distinction carries K2 again. A rental that recorded no
-- deposit must produce text that says nothing about one; 0 would have the
-- model write "depozito istenmiyor", which is a claim nobody made and which
-- is, in this market, a significant one.
--
-- Not constrained to rentals at the database level. A deposit on a sale is
-- meaningless rather than dangerous, the form does not offer it, and a check
-- spanning two columns would have to be revisited the first time some other
-- kind of listing wants one.

alter table public.listings
  add column deposit_minor_units bigint
    check (deposit_minor_units is null or deposit_minor_units >= 0);

comment on column public.listings.deposit_minor_units is
  'Depozito: the rental deposit, in the minor units of this listing''s currency_code. Null means not recorded, which is not the same as zero (K2).';
