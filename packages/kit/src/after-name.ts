/** «Oli, frutta secca, semi.» after a name: «oli, frutta secca, semi»; «DIAAS», «ALA» stay. */
export const afterName = (text: string) =>
  text.replace(/^\p{Lu}(?=\p{Ll}|['’ ])/u, (c) => c.toLowerCase()).replace(/\.$/, "");
