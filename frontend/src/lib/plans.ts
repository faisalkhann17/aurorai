export type Tier = "free" | "plus" | "pro";

export interface PlanInfo {
  id: Tier;
  name: string;
  limit: number;
  price: string;
  tagline: string;
  features: string[];
  highlight?: boolean;
}

export const PLANS: Record<Tier, PlanInfo> = {
  free: {
    id: "free",
    name: "Free",
    limit: 100,
    price: "$0",
    tagline: "Get a feel for Aurora.",
    features: ["100 messages / month", "Image & file attachments", "Conversation history"],
  },
  plus: {
    id: "plus",
    name: "Plus",
    limit: 10000,
    price: "$9",
    tagline: "For everyday creative work.",
    features: ["10,000 messages / month", "Priority responses", "Everything in Free"],
    highlight: true,
  },
  pro: {
    id: "pro",
    name: "Pro",
    limit: 50000,
    price: "$29",
    tagline: "Power users & teams.",
    features: ["50,000 messages / month", "Highest priority", "Everything in Plus"],
  },
};

export const TIER_ORDER: Tier[] = ["free", "plus", "pro"];

export const formatNumber = (n: number) => n.toLocaleString();
