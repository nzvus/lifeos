/** For `e2e/layout.spec.ts`: each thing on the page, what it is and what its look says of it. */
export function edgesInPage(): {
  is: "off" | "grown" | "chosen" | "field" | "press" | "fact";
  what: string;
  tile: string;
  words: string;
  where: string;
  edge: string;
  ground: string;
  alpha: number;
  opens: boolean;
  /** "" when its look says what it is. */
  bad: string;
}[];
