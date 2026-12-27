import { expect, it } from 'vitest';
import { forSale, GEAR } from '../src/config/gear';

const q = (s?: string) => (s ? `'${s.replaceAll("'", "''")}'` : 'null');

// After changing an item: npx vitest run tests/items.test.ts -u, then run the file in the SQL editor.
it('supabase/items.sql has every item of the game', async () => {
  const rows = GEAR.map((g) => `  (${q(g.id)}, ${q(g.slot)}, ${q(g.nameEn)}, ${q(g.nameJp)}, ${forSale(g) ? g.price : 'null'}, ${q(g.rarity)})`);
  await expect(`-- Made from apps/web/src/config/gear.ts by apps/web/tests/items.test.ts. Safe to repeat.
insert into public.items (id, slot, name_en, name_jp, price, rarity) values
${rows.join(',\n')}
on conflict (id) do update set slot = excluded.slot, name_en = excluded.name_en, name_jp = excluded.name_jp, price = excluded.price, rarity = excluded.rarity;
`).toMatchFileSnapshot('../../../supabase/items.sql');
});
