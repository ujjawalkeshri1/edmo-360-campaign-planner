import { z } from "zod";
import type { Asset, Campaign, Recommendation, Role } from "@/types/campaign";
export const briefSchema = z.object({
  event_type: z.string().min(1, "Choose an event type"),
  program: z.string().min(1, "Choose a program"),
  event_title: z.string().min(4, "Enter a title with at least 4 characters"),
  event_date: z.string().min(1, "Choose an event date"),
  event_time: z.string().min(1, "Choose an event time"),
  time_zone: z.string().min(1, "Choose a time zone"),
  target_audience: z.string().min(5, "Describe your target audience"),
  registration_goal: z.coerce.number<number>().int().positive("Enter a positive registration goal"),
  budget: z.coerce.number<number>().positive("Enter a budget greater than zero"),
});
export const canPlan = (role: Role | undefined) => role === "MARKETING";
export const projections = (recommendations: Recommendation[]) =>
  recommendations
    .filter((r) => r.selected)
    .reduce(
      (a, r) => ({
        budget: a.budget + r.allocated_budget,
        registrations:
          a.registrations +
          (r.cost_per_registration > 0
            ? Math.floor(r.allocated_budget / r.cost_per_registration)
            : 0),
      }),
      { budget: 0, registrations: 0 },
    );
export const statusLabels: Record<Campaign["status"], string> = {
  DRAFT: "Draft",
  RECOMMENDATIONS_READY: "Strategy ready",
  PLAN_APPROVED: "Plan approved",
  ASSETS_DRAFTED: "Awaiting approval",
  READY_TO_LAUNCH: "Ready to launch",
  LAUNCHED: "Launched",
};
function hasClaim(content: Record<string, string>, patterns: RegExp[]) {
  const text = Object.values(content)
    .join(" ")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/’/g, "'")
    .replace(/[\s\-_]+/g, " ");
  return patterns.some((pattern) =>
    Array.from(text.matchAll(pattern)).some(
      (match) =>
        !/\b(?:no|not|never|cannot|can't|won't|don't|isn't|doesn't)\s+$/i.test(
          text.slice(0, match.index),
        ),
    ),
  );
}
export const characterCount = (value: string) => Array.from(value).length;
export const assetTitle = (a: Asset) =>
  a.asset_type === "AD"
    ? `${a.channel} ad`
    : a.asset_type === "LANDING_PAGE"
      ? "Event landing page"
      : "Registration form";
export function validateAsset(asset: Asset) {
  const checks = [
    {
      name: "No admission guarantees",
      passed: !hasClaim(asset.content, [
        /\b(?:guaranteed|assured|certain)\s+(?:your\s+|a\s+)?(?:admission|acceptance)\b/gi,
        /\b100\s*(?:%|percent)\s+(?:admission|acceptance)\b/gi,
        /\byou(?:\s+will|'ll)\s+(?:definitely\s+)?(?:be\s+)?(?:admitted|accepted)\b/gi,
        /\b(?:guarantees?|promises?|assures?)\s+(?:you\s+)?(?:a\s+|your\s+)?(?:admission|acceptance)\b/gi,
        /\b(?:admission|acceptance)\s+(?:is\s+|will\s+be\s+|'s\s+)?(?:guaranteed|assured|promised|certain|a\s+certainty)\b/gi,
        /\byou(?:\s+will|'ll)\s+(?:definitely\s+)?(?:get|receive|secure|land)\s+(?:a\s+|your\s+)?(?:admission|acceptance)\b/gi,
      ]),
      message: "Remove any promise of guaranteed admission.",
    },
    {
      name: "No outcome guarantees",
      passed: !hasClaim(asset.content, [
        /\b(?:guaranteed|assured|certain)\s+(?:your\s+|a\s+)?(?:job(?:\s+placement)?|employment|salary|career\s+outcomes|success)\b/gi,
        /\b100\s*(?:%|percent)\s+(?:placement|employment|job\s+placement|job|salary|career\s+outcomes|success)\b/gi,
        /\byou(?:\s+will|'ll)\s+(?:definitely\s+)?(?:be\s+)?(?:hired|employed)\b/gi,
        /\b(?:guarantees?|promises?|assures?)\s+(?:you\s+)?(?:a\s+|your\s+)?(?:job(?:\s+placement)?|employment|salary|career\s+outcomes|success)\b/gi,
        /\b(?:job(?:\s+placement)?|employment|salary|career\s+outcomes|success)\s+(?:is\s+|will\s+be\s+|'s\s+)?(?:guaranteed|assured|promised|certain|a\s+certainty)\b/gi,
        /\byou(?:\s+will|'ll)\s+(?:definitely\s+)?(?:get|receive|secure|land)\s+(?:a\s+|your\s+)?(?:job|employment|salary|career\s+outcomes|success)\b/gi,
      ]),
      message: "Remove any promise of guaranteed outcomes.",
    },
  ];
  if (asset.channel === "Google Search")
    checks.push(
      {
        name: "Headline length",
        passed:
          characterCount(asset.content["headline"] ?? "") > 0 &&
          characterCount(asset.content["headline"] ?? "") <= 30,
        message: "Use a headline of 1–30 characters.",
      },
      {
        name: "Description length",
        passed:
          characterCount(asset.content["description"] ?? "") > 0 &&
          characterCount(asset.content["description"] ?? "") <= 90,
        message: "Use a description of 1–90 characters.",
      },
    );
  if (asset.asset_type === "REGISTRATION_FORM")
    checks.push({
      name: "Explicit email consent",
      passed:
        asset.content["email_consent"] === "true" && asset.content["consent_default"] !== "true",
      message: "Include an explicit, unchecked email-consent checkbox.",
    });
  return checks;
}
export function launchReadiness(c: Campaign) {
  const channels = c.recommendations.filter((r) => r.selected);
  const checks = [
    {
      label: "Campaign plan approved",
      passed: ["PLAN_APPROVED", "ASSETS_DRAFTED", "READY_TO_LAUNCH", "LAUNCHED"].includes(c.status),
    },
    { label: "At least one selected channel", passed: channels.length > 0 },
    {
      label: "Budget is within the available amount",
      passed: projections(c.recommendations).budget <= c.budget,
    },
    ...channels.map((r) => ({
      label: `${r.channel} advertising asset approved`,
      passed: c.assets.some(
        (a) =>
          a.asset_type === "AD" &&
          a.channel === r.channel &&
          a.status === "APPROVED" &&
          validateAsset(a).every((v) => v.passed),
      ),
    })),
    ...(["LANDING_PAGE", "REGISTRATION_FORM"] as const).map((t) => ({
      label: `${t === "LANDING_PAGE" ? "Landing page" : "Registration form"} approved`,
      passed: c.assets.some(
        (a) =>
          a.asset_type === t && a.status === "APPROVED" && validateAsset(a).every((v) => v.passed),
      ),
    })),
  ];
  return { ready: checks.every((c) => c.passed) && c.status !== "LAUNCHED", checks };
}
export const accessibleStep = (c: Campaign) =>
  c.status === "DRAFT"
    ? 1
    : c.status === "RECOMMENDATIONS_READY"
      ? 2
      : c.status === "PLAN_APPROVED"
        ? 3
        : c.status === "ASSETS_DRAFTED"
          ? 4
          : 5;
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
export const dateLabel = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
