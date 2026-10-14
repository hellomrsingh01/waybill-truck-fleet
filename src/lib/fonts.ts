import { Poppins } from "next/font/google";

/**
 * Poppins, self-hosted.
 *
 * One instance for the whole app: `next/font` deduplicates per module, so a
 * second `Poppins({...})` elsewhere would download and serve a second copy of
 * the same faces. The sidebar and the sign-in scene both draw on this.
 */
export const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-poppins",
});
