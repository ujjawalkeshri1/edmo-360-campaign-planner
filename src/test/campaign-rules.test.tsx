import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import {
  briefSchema,
  projections,
  validateAsset,
  launchReadiness,
  canPlan,
  accessibleStep,
} from "@/features/rules";
import { StatusBadge } from "@/components/common";
import { mockRequest, exampleBrief } from "@/mocks/adapter";
import type { Asset, Campaign, Recommendation, User } from "@/types/campaign";
const rec: Recommendation = {
  channel: "Google Search",
  target_audience: "Professionals",
  reason: "Search intent",
  cost_per_registration: 22,
  allocated_budget: 100,
  selected: true,
};
function asset(patch: Partial<Asset> = {}): Asset {
  return {
    id: "a",
    campaign_id: "c",
    asset_type: "AD",
    channel: "Google Search",
    content: {
      headline: "Explore our Online MBA",
      description: "Meet our faculty at the next webinar.",
    },
    status: "APPROVED",
    version: 1,
    updated_at: "2026-12-29T00:00:00Z",
    compliance: [],
    ...patch,
  };
}
function campaign(patch: Partial<Campaign> = {}): Campaign {
  return {
    ...exampleBrief,
    id: "c",
    status: "ASSETS_DRAFTED",
    created_at: "2026-12-29T00:00:00Z",
    updated_at: "2026-12-29T00:00:00Z",
    recommendations: [rec],
    assets: [
      asset(),
      asset({ id: "l", asset_type: "LANDING_PAGE", channel: "Website" }),
      asset({
        id: "f",
        asset_type: "REGISTRATION_FORM",
        channel: "Website",
        content: { email_consent: "true", consent_default: "false" },
      }),
    ],
    launched_at: null,
    ...patch,
  };
}
beforeEach(() => {
  localStorage.clear();
  cleanup();
});
describe("Event brief validation", () => {
  it("accepts the fictional example brief", () =>
    expect(briefSchema.safeParse(exampleBrief).success).toBe(true));
  it("keeps the example event far enough in the future to use", () =>
    expect(Date.parse(`${exampleBrief.event_date}T17:00:00Z`)).toBeGreaterThan(
      Date.now() + 30 * 24 * 60 * 60 * 1000,
    ));
  it("rejects an empty title, nonpositive budget and fractional goal", () =>
    expect(
      briefSchema.safeParse({ ...exampleBrief, event_title: "", budget: 0, registration_goal: 1.5 })
        .success,
    ).toBe(false));
});
describe("Budget calculations", () => {
  it("floors each selected channel projection", () =>
    expect(projections([rec, { ...rec, allocated_budget: 77 }])).toEqual({
      budget: 177,
      registrations: 7,
    }));
  it("does not include unselected channels", () =>
    expect(projections([rec, { ...rec, selected: false, allocated_budget: 1000 }])).toEqual({
      budget: 100,
      registrations: 4,
    }));
  it("blocks launch on budget overflow", () =>
    expect(launchReadiness(campaign({ budget: 50 })).ready).toBe(false));
});
describe("Compliance", () => {
  it("allows exactly 30 headline characters and 90 description characters", () =>
    expect(
      validateAsset(
        asset({ content: { headline: "a".repeat(30), description: "b".repeat(90) } }),
      ).every((c) => c.passed),
    ).toBe(true));
  it("blocks Google text over both limits", () =>
    expect(
      validateAsset(
        asset({ content: { headline: "a".repeat(31), description: "b".repeat(91) } }),
      ).filter((c) => !c.passed),
    ).toHaveLength(2));
  it("counts supplementary Unicode characters consistently at Google limits", () => {
    const symbol = "\u{1F680}";
    expect(
      validateAsset(
        asset({ content: { headline: symbol.repeat(30), description: symbol.repeat(90) } }),
      ).every((check) => check.passed),
    ).toBe(true);
    expect(
      validateAsset(
        asset({ content: { headline: symbol.repeat(31), description: symbol.repeat(91) } }),
      ).filter((check) => !check.passed),
    ).toHaveLength(2);
  });
  it("blocks admission and outcome guarantees", () =>
    expect(
      validateAsset(
        asset({
          content: {
            headline: "Guaranteed admission",
            description: "Guaranteed employment for you.",
          },
        }),
      ).filter((c) => !c.passed),
    ).toHaveLength(2));
  it("blocks promises even when a separate disclaimer is present", () => {
    const checks = validateAsset(
      asset({
        channel: "Meta Ads",
        content: {
          headline: "Admission is not guaranteed",
          description: "We guarantee you a job.",
        },
      }),
    );
    expect(checks.find((check) => check.name === "No outcome guarantees")?.passed).toBe(false);
  });
  it("does not treat a directly negated guarantee as a promise", () => {
    const checks = validateAsset(
      asset({ channel: "Meta Ads", content: { body: "There is no guaranteed admission." } }),
    );
    expect(checks.every((check) => check.passed)).toBe(true);
  });
  it("detects a guarantee split across content fields", () => {
    const checks = validateAsset(
      asset({ channel: "Meta Ads", content: { headline: "Guaranteed", description: "admission" } }),
    );
    expect(checks.find((check) => check.name === "No admission guarantees")?.passed).toBe(false);
  });
  it.each([
    ["Admission is assured.", "No admission guarantees"],
    ["Admission is certain.", "No admission guarantees"],
    ["Employment is certain.", "No outcome guarantees"],
    ["ＧＵＡＲＡＮＴＥＥＤ-admission", "No admission guarantees"],
    ["Guaran\u200bteed employment.", "No outcome guarantees"],
    ["Admission is a certainty.", "No admission guarantees"],
    ["You'll definitely be accepted.", "No admission guarantees"],
    ["You will land a job.", "No outcome guarantees"],
    ["100 percent acceptance.", "No admission guarantees"],
    ["We promise you a job.", "No outcome guarantees"],
    ["You will get a job after graduation.", "No outcome guarantees"],
  ])("blocks the claim %s", (text, rule) => {
    const checks = validateAsset(asset({ channel: "Meta Ads", content: { body: text } }));
    expect(checks.find((check) => check.name === rule)?.passed).toBe(false);
  });
  it.each([
    "Admission is not guaranteed.",
    "We do not guarantee employment.",
    "We cannot guarantee admission.",
  ])("allows the disclaimer %s", (body) => {
    expect(
      validateAsset(asset({ channel: "Meta Ads", content: { body } })).every((c) => c.passed),
    ).toBe(true);
  });
  it("blocks missing email consent", () =>
    expect(
      validateAsset(
        asset({
          asset_type: "REGISTRATION_FORM",
          channel: "Website",
          content: { email_consent: "false" },
        }),
      ).some((c) => !c.passed),
    ).toBe(true));
  it("blocks prechecked email consent", () =>
    expect(
      validateAsset(
        asset({
          asset_type: "REGISTRATION_FORM",
          channel: "Website",
          content: { email_consent: "true", consent_default: "true" },
        }),
      ).some((c) => !c.passed),
    ).toBe(true));
});
describe("Roles, approval rendering and launch gating", () => {
  it("permits Marketing and denies Admissions", () => {
    expect(canPlan("MARKETING")).toBe(true);
    expect(canPlan("ADMISSIONS")).toBe(false);
  });
  it("renders approval state", () => {
    render(<StatusBadge status="APPROVED" />);
    expect(screen.getByText("Approved")).toBeInTheDocument();
  });
  it("allows launch only with all required approved assets", () => {
    expect(launchReadiness(campaign()).ready).toBe(true);
    expect(launchReadiness(campaign({ assets: [asset()] })).ready).toBe(false);
    expect(
      launchReadiness(
        campaign({ assets: campaign().assets.map((a) => ({ ...a, status: "DRAFT" })) }),
      ).ready,
    ).toBe(false);
  });
  it("does not launch a campaign twice", () =>
    expect(launchReadiness(campaign({ status: "LAUNCHED" })).ready).toBe(false));
  it("uses campaign state to gate wizard steps", () => {
    expect(accessibleStep(campaign({ status: "DRAFT" }))).toBe(1);
    expect(accessibleStep(campaign({ status: "PLAN_APPROVED" }))).toBe(3);
    expect(accessibleStep(campaign({ status: "READY_TO_LAUNCH" }))).toBe(5);
  });
});
describe("Isolated demo workflow", () => {
  beforeEach(async () => {
    await mockRequest("/auth/login", "POST", {
      email: "marketing@example.edu",
      password: "MarketingDemo123!",
    });
  });
  it("invalidates an asset approval after an edit and records the action", async () => {
    const all = await mockRequest<Campaign[]>("/campaigns", "GET");
    const c = all.find((c) => c.status === "READY_TO_LAUNCH");
    const a = c?.assets[0];
    expect(a).toBeDefined();
    if (!a || !c) throw new Error("Seed campaign missing");
    const updated = await mockRequest<Asset>(`/assets/${a.id}`, "PATCH", {
      content: { ...a.content, headline: "Updated draft headline" },
    });
    expect(updated.status).toBe("DRAFT");
    expect(updated.version).toBe(2);
    const reloaded = await mockRequest<Campaign>(`/campaigns/${c.id}`, "GET");
    expect(reloaded.status).toBe("ASSETS_DRAFTED");
    const audit = await mockRequest<{ action: string }[]>("/audit", "GET");
    expect(audit[0]?.action).toBe("EDITED");
  });
  it("invalidates approval after regeneration", async () => {
    const all = await mockRequest<Campaign[]>("/campaigns", "GET");
    const a = all.find((c) => c.status === "READY_TO_LAUNCH")?.assets[0];
    if (!a) throw new Error("Seed asset missing");
    const updated = await mockRequest<Asset>(`/assets/${a.id}/regenerate`, "POST");
    expect(updated.status).toBe("DRAFT");
    expect(updated.version).toBe(2);
  });
  it("refuses noncompliant asset approval", async () => {
    const all = await mockRequest<Campaign[]>("/campaigns", "GET");
    const a = all[0]?.assets.find((a) => a.channel === "Google Search");
    if (!a) throw new Error("Seed asset missing");
    await mockRequest(`/assets/${a.id}`, "PATCH", {
      content: { headline: "a".repeat(31), description: "Valid" },
    });
    await expect(mockRequest(`/assets/${a.id}/approve`, "POST")).rejects.toMatchObject({
      status: 422,
    });
  });
  it("refuses missing assets and persists a confirmed simulated launch", async () => {
    const all = await mockRequest<Campaign[]>("/campaigns", "GET");
    const draft = all.find((c) => c.status === "DRAFT");
    const ready = all.find((c) => c.status === "READY_TO_LAUNCH");
    if (!draft || !ready) throw new Error("Seed campaigns missing");
    await expect(mockRequest(`/campaigns/${draft.id}/launch`, "POST")).rejects.toMatchObject({
      status: 422,
    });
    const launched = await mockRequest<Campaign>(`/campaigns/${ready.id}/launch`, "POST");
    expect(launched.status).toBe("LAUNCHED");
    expect(launched.launched_at).not.toBeNull();
    const saved = await mockRequest<Campaign>(`/campaigns/${ready.id}`, "GET");
    expect(saved.status).toBe("LAUNCHED");
  });
  it("denies campaign reads for the Admissions demo account", async () => {
    const user = await mockRequest<User>("/auth/login", "POST", {
      email: "admissions@example.edu",
      password: "AdmissionsDemo123!",
    });
    expect(user.role).toBe("ADMISSIONS");
    await expect(mockRequest("/campaigns", "GET")).rejects.toMatchObject({ status: 403 });
  });
  it("resumes saved drafts from browser demo storage", async () => {
    const created = await mockRequest<Campaign>("/campaigns", "POST", exampleBrief);
    const saved = await mockRequest<Campaign>(`/campaigns/${created.id}`, "GET");
    expect(saved.event_title).toBe(exampleBrief.event_title);
    expect(saved.status).toBe("DRAFT");
  });
});
