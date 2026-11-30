import { Courier_Prime, Josefin_Sans, Jost, Mrs_Saint_Delafield } from "next/font/google";

// The four families of the static site, self-hosted by next/font (RD-29). Only the weights the
// stylesheet renders: the static link also requested Josefin Sans 400 and Jost 500, which no rule
// uses (docs/DESIGN_MAP.md §8 #3); browsers never fetched them there, but next/font would preload
// them here and spend the R01-9 mobile budget on unused bytes.
export const josefin = Josefin_Sans({ weight: "300", subsets: ["latin"], display: "swap", variable: "--font-josefin" });
export const jost = Jost({ weight: ["300", "400"], subsets: ["latin"], display: "swap", variable: "--font-jost" });
export const courier = Courier_Prime({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-courier" });
// The script face is never above the fold: not preloaded, so it does not compete with the hero (R01-9).
export const script = Mrs_Saint_Delafield({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-script",
  preload: false,
});

/** The four font variables, for the <html> className of every document layout. */
export const fontVariables = `${josefin.variable} ${jost.variable} ${courier.variable} ${script.variable}`;
