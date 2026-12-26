/* Instructions Claude gets with each photo. Used by the server and by the Claude artifact version. */
(function (root) {
const PROMPT = `The image shows one player's mahjong hand (Chinese tiles). Transcribe every face-up tile exactly as seen. Do not guess what would make a good or complete hand, and do not add tiles that are not visible.
Codes: characters 萬 1m-9m; bamboo/sticks 1s-9s (1s is usually a bird); dots/circles 1p-9p; winds E S W N (東南西北); dragons R (red 中), G (green 發), B (white: blank or a blue frame). Flower and season tiles (plants, figures, often numbered in a corner) are NOT hand tiles: only count them.
Work left to right, row by row. Count the pips or sticks on each tile individually: check 6p/8p/9p, 7p, 6s/8s/9s, 7s, and the numerals 一二三 / 四五六 / 七八九. The tiles may be rotated or upside down.
Exposed sets are groups of 3 or 4 set clearly apart from the main row, often with one tile turned sideways. A kong with two or four face-down tiles is a concealed kong: give all four codes and hidden true. If nothing is clearly set apart, put every tile in "hand". A single tile set apart from the rest is the winning tile: include it in "hand" and also give it as "winning", otherwise "winning" is null.
Reply with JSON only: {"tiles_seen":number,"melds":[{"tiles":["5p","5p","5p"],"hidden":false}],"hand":["1m"],"winning":null,"flowers":0,"unsure":["codes of any tiles you could not read clearly"]}
If there are no mahjong tiles, reply {"tiles_seen":0,"melds":[],"hand":[],"winning":null,"flowers":0,"unsure":[]}.`;
if (typeof module !== 'undefined') module.exports = PROMPT; else root.MAHJONG_PROMPT = PROMPT;
})(typeof self !== 'undefined' ? self : this);
