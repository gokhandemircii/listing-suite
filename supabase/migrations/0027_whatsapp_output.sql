-- An eighth text output: the WhatsApp message.
--
-- It is how a Turkish agent actually sends a property to one person. The
-- listing text is a shop window and the email is a mailing list; neither
-- reads right pasted into a chat, and agents were pasting the short
-- description, which is written to be scanned in a search result rather than
-- read by someone holding a phone.
--
-- Additive: the check constraint only grows. Narrowing it would mean deciding
-- what happens to rows that no longer pass, and nothing here needs that.

alter table public.assets
  drop constraint if exists assets_type_check;

alter table public.assets
  add constraint assets_type_check check (
    type in (
      'listing_description',
      'short_description',
      'social_caption',
      'reel_script',
      'email',
      'flyer',
      'landing_page',
      'viewing_invite',
      'whatsapp_message'
    )
  );

-- The review table carries the same list, and it is checked FIRST: K11 means
-- standards_reviews is inserted before assets, so a type this constraint does
-- not know fails the chain before an output row is ever attempted. Leaving
-- this one behind would have made the new output silently unproducible.

alter table public.standards_reviews
  drop constraint if exists standards_reviews_asset_type_check;

alter table public.standards_reviews
  add constraint standards_reviews_asset_type_check check (
    asset_type in (
      'listing_description',
      'short_description',
      'social_caption',
      'reel_script',
      'email',
      'flyer',
      'landing_page',
      'viewing_invite',
      'whatsapp_message'
    )
  );
