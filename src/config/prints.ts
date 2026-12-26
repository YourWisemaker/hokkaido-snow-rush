import type { OutfitPattern } from '../contracts';
import chibi from '../assets/prints/chibi.webp?url';
import huri from '../assets/prints/huri.webp?url';
import manga from '../assets/prints/manga.webp?url';
import neon from '../assets/prints/neon.webp?url';

/** Pictures printed on jackets, drawn by tools/prints. 1024 px square; the back piece is the left PRINT_BACK of it, full height. */
export const PRINTS: Partial<Record<OutfitPattern, string>> = { manga, chibi, neon, huri };
export const PRINT_BACK = 704 / 1024;
