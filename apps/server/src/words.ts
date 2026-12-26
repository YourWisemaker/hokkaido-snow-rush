// English, Indonesian and Japanese. Whole words in Latin letters, so that Scunthorpe may ski.
const LATIN = 'fuck(?:er|ing|ed)?|motherfucker|shit(?:ty)?|bitch(?:es)?|cunt|asshole|dick(?:head)?|pussy|cock|whore|slut|bastard|nigg(?:er|a)s?|fag(?:got)?s?|retard(?:ed)?|rape|porn|sex|nude?s?|kys|anjing|anjir|bangsat|kontol|memek|ngentot|entot|jancok|babi|goblok|tolol|bajingan|pelacur|perek|lonte|tempik|pepek|bokep';
const KANA = 'ちんこ|ちんぽ|まんこ|おまんこ|セックス|せっくす|死ね|しね|殺す|ころす|きちがい|キチガイ|レイプ|エロ|ヤリマン|くたばれ';
const BAD = new RegExp(`(?<![\\p{L}])(?:${LATIN})(?![\\p{L}])|${KANA}`, 'giu');
const LINK = /https?:|www\.|[\w-]\.(?:com|net|org|io|gg|me|id|jp|xyz|app|dev|ru|co|tv|ly)\b|\S@\S/i;
const PHONE = /\d(?:[\s().-]?\d){9,}/; // ten digits or more. A UID has nine

/** One line of chat as others may see it. Null: a link, an address or a phone number, which nobody needs to give a stranger. */
export function clean(text: string): string | null {
  const line = text.normalize('NFKC').replace(/[\p{C}\s]+/gu, ' ').trim();
  if (!line || LINK.test(line) || PHONE.test(line)) return null;
  return line.replace(BAD, (w) => '*'.repeat([...w].length));
}
