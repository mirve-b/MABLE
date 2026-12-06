import type { Billing, Question } from "./api";

/**
 * The one questionnaire format. When sending, admins switch questions off or add their own;
 * this master list itself stays the same for every client.
 */
export const MASTER: readonly Question[] = [
  { id: "about", text: "Tell us about your business.", type: "long" },
  { id: "need", text: "What do you need from us?", type: "choice", options: ["Brand", "Website", "App", "Content", "Not sure yet"] },
  { id: "audience", text: "Who are your customers?", type: "long" },
  { id: "feel", text: "How should people feel when they see your brand?", type: "long" },
  { id: "love", text: "Three brands or sites you love, and why.", type: "long" },
  { id: "avoid", text: "Anything you don't want?", type: "long" },
  { id: "colours", text: "Colours you love or hate?", type: "short" },
  { id: "assets", text: "Do you already have a logo, fonts or brand files?", type: "choice", options: ["Yes", "Some", "No"] },
  { id: "deadline", text: "When do you need it?", type: "short" },
  { id: "budget", text: "Budget range?", type: "short" },
  { id: "signoff", text: "Who signs off on decisions?", type: "short" },
  { id: "else", text: "Anything else we should know?", type: "long" },
];

/** placeholders until the studio fills in Billing on /admin → Team */
export const DEFAULT_BILLING: Billing = {
  studio: "MABLE",
  address: "",
  email: "studio@mable.cc",
  phone: "",
  payment: "",
  terms: "Payment is due within 14 days of the invoice date, to the bank account listed. Questions? Write to studio@mable.cc.",
  currency: "USD",
  terms_days: 14,
  tax_rate: 0,
};
