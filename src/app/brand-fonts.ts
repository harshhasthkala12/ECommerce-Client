import localFont from "next/font/local";

export const fraunces = localFont({
  src: "./fonts/fraunces-variable.ttf",
  display: "swap",
  style: "normal",
  weight: "100 900",
  variable: "--font-fraunces",
});

export const workSans = localFont({
  src: "./fonts/work-sans-variable.ttf",
  display: "swap",
  style: "normal",
  weight: "100 900",
  variable: "--font-work-sans",
});
