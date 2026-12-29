import type { Asset, AuditEvent, Brief, Campaign, Recommendation, User } from "@/types/campaign";
import { launchReadiness, validateAsset, projections } from "@/features/rules";
interface DemoState {
  user: User | null;
  campaigns: Campaign[];
  audit: AuditEvent[];
}
const key = "edmo360-demo-v1";
const marketing: User = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Alex Morgan",
  email: "marketing@example.edu",
  role: "MARKETING",
};
const channels = [
  "Meta Ads",
  "LinkedIn Ads",
  "Google Search",
  "Retargeting",
  "Organic Social",
  "Email Marketing",
];
export const exampleBrief: Brief = {
  event_type: "Webinar",
  program: "Online MBA",
  event_title: "Discover your future: Online MBA",
  event_date: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  event_time: "17:00",
  time_zone: "America/New_York",
  target_audience: "Working professionals looking to advance their careers",
  registration_goal: 200,
  budget: 4000,
};
function recommendations(budget: number): Recommendation[] {
  const costs = [22, 38, 25, 18, 8, 5];
  const portions = [0.3, 0.2, 0.25, 0.1, 0.05, 0.1];
  return channels.map((channel, i) => ({
    channel,
    target_audience:
      i === 1
        ? "Mid-career professionals and business leaders"
        : "Prospective students interested in graduate education",
    reason:
      [
        "Reach high-intent prospective students with compelling visual stories.",
        "Connect with professionals ready to take the next step in their careers.",
        "Capture active searches for your program and upcoming events.",
        "Re-engage visitors who have already shown interest.",
        "Build trust through your university’s community and social presence.",
        "Activate your opted-in audience with a personalized invitation.",
      ][i] ?? "",
    cost_per_registration: costs[i] ?? 20,
    allocated_budget: Math.floor(budget * (portions[i] ?? 0)),
    selected: true,
  }));
}
function makeAssets(c: Campaign): Asset[] {
  return [
    ...c.recommendations
      .filter((r) => r.selected)
      .map((r) => ({
        asset_type: "AD" as const,
        channel: r.channel,
        content: {
          headline:
            r.channel === "Google Search"
              ? "Explore our Online MBA"
              : `Your next chapter starts here`,
          description:
            "Meet our faculty and explore a flexible degree. Join our upcoming information event.",
          call_to_action: "Register now",
        },
      })),
    {
      asset_type: "LANDING_PAGE" as const,
      channel: "Website",
      content: {
        hero_title: c.event_title,
        subtitle: "A new perspective. A world of possibilities.",
        description:
          "Get to know Connected University. Meet our faculty, explore your program, and discover a learning experience built around you.",
        event_details: `${c.event_date} · ${c.event_time} · ${c.time_zone}`,
        program_details: c.program,
        benefits: "Meet expert faculty\nExplore flexible learning\nGet your questions answered",
        call_to_action: "Reserve your place",
      },
    },
    {
      asset_type: "REGISTRATION_FORM" as const,
      channel: "Website",
      content: {
        first_name: "true",
        last_name: "true",
        email: "true",
        program_interest: "true",
        email_consent: "true",
        consent_default: "false",
      },
    },
  ].map((a) => {
    const asset: Asset = {
      ...a,
      id: crypto.randomUUID(),
      campaign_id: c.id,
      status: "DRAFT",
      version: 1,
      updated_at: new Date().toISOString(),
      compliance: [],
    };
    asset.compliance = validateAsset(asset);
    return asset;
  });
}
function seed(): DemoState {
  const names = [
    "Online MBA: Your next chapter",
    "Discover MS Computer Science",
    "Spring Campus Open House",
    "Data Science Career Pathways",
    "Engineering the Future",
    "Undergraduate Business Preview",
    "MBA Application Workshop",
    "Virtual Graduate Recruitment",
  ];
  const statuses: Campaign["status"][] = [
    "ASSETS_DRAFTED",
    "LAUNCHED",
    "DRAFT",
    "READY_TO_LAUNCH",
    "RECOMMENDATIONS_READY",
    "LAUNCHED",
    "DRAFT",
    "PLAN_APPROVED",
  ];
  const budgets = [4000, 6500, 3000, 4500, 5000, 2500, 2000, 3500];
  const campaigns = names.map((name, i) => {
    const c: Campaign = {
      ...exampleBrief,
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      event_title: name,
      event_type:
        i === 2
          ? "Open House"
          : i === 6
            ? "Application Workshop"
            : i === 7
              ? "Virtual Recruitment Event"
              : "Webinar",
      program:
        [
          "Online MBA",
          "MS Computer Science",
          "All programs",
          "Data Science",
          "Engineering",
          "Undergraduate Business",
          "Online MBA",
          "Graduate programs",
        ][i] ?? "Online MBA",
      budget: budgets[i] ?? 4000,
      registration_goal: [200, 250, 150, 200, 250, 120, 100, 180][i] ?? 200,
      event_date: `2027-01-${String(14 + i * 2).padStart(2, "0")}`,
      status: statuses[i] ?? "DRAFT",
      created_at: "2026-12-12T09:00:00Z",
      updated_at: `2026-12-${String(28 - i).padStart(2, "0")}T10:30:00Z`,
      recommendations: [],
      assets: [],
      launched_at: i === 1 || i === 5 ? "2026-12-20T14:00:00Z" : null,
    };
    if (c.status !== "DRAFT") c.recommendations = recommendations(c.budget);
    if (["ASSETS_DRAFTED", "READY_TO_LAUNCH", "LAUNCHED"].includes(c.status)) {
      c.assets = makeAssets(c);
      c.assets.forEach((a, j) => {
        if (c.status !== "ASSETS_DRAFTED" || j < 3) a.status = "APPROVED";
      });
    }
    return c;
  });
  return {
    user: null,
    campaigns,
    audit: [
      {
        id: crypto.randomUUID(),
        timestamp: "2026-12-28T10:30:00Z",
        user: "Alex Morgan",
        role: "MARKETING",
        action: "ASSET_APPROVED",
        campaign_id: campaigns[0]?.id ?? "",
        campaign: names[0] ?? "",
        asset: "Google Search ad",
        details: "Advertising content passed all compliance checks.",
      },
      {
        id: crypto.randomUUID(),
        timestamp: "2026-12-27T14:15:00Z",
        user: "Alex Morgan",
        role: "MARKETING",
        action: "LAUNCHED",
        campaign_id: campaigns[1]?.id ?? "",
        campaign: names[1] ?? "",
        asset: null,
        details: "Campaign launched in simulation. No real advertising spend.",
      },
      {
        id: crypto.randomUUID(),
        timestamp: "2026-12-26T09:20:00Z",
        user: "Alex Morgan",
        role: "MARKETING",
        action: "CREATED",
        campaign_id: campaigns[2]?.id ?? "",
        campaign: names[2] ?? "",
        asset: null,
        details: "Event brief saved as a draft.",
      },
    ],
  };
}
function load(): DemoState {
  const raw = localStorage.getItem(key);
  if (raw) {
    try {
      return JSON.parse(raw) as DemoState;
    } catch {
      localStorage.removeItem(key);
    }
  }
  const s = seed();
  save(s);
  return s;
}
function save(s: DemoState) {
  localStorage.setItem(key, JSON.stringify(s));
}
function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}
export async function mockRequest<T>(path: string, method: string, body?: unknown): Promise<T> {
  const s = load();
  let result: unknown;
  const data = (body ?? {}) as Record<string, unknown>;
  if (path === "/auth/me") return s.user as T;
  if (path === "/auth/login") {
    if (data["email"] === "marketing@example.edu" && data["password"] === "MarketingDemo123!")
      s.user = marketing;
    else if (
      data["email"] === "admissions@example.edu" &&
      data["password"] === "AdmissionsDemo123!"
    )
      s.user = {
        ...marketing,
        name: "Jamie Taylor",
        email: "admissions@example.edu",
        role: "ADMISSIONS",
      };
    else fail(401, "The email or password is incorrect.");
    save(s);
    return s.user as T;
  }
  if (path === "/auth/logout") {
    s.user = null;
    save(s);
    return null as T;
  }
  if (!s.user) fail(401, "Your session has expired. Please sign in.");
  if (s.user.role !== "MARKETING") fail(403, "Campaign planning requires the Marketing role.");
  const parts = path.split("/").filter(Boolean);
  const c = s.campaigns.find((c) => c.id === parts[1]);
  function audit(action: string, c: Campaign, details: string, asset: Asset | null = null) {
    s.audit.unshift({
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      user: s.user?.name ?? "Marketing user",
      role: "MARKETING",
      action,
      campaign_id: c.id,
      campaign: c.event_title,
      asset: asset
        ? `${asset.channel} ${asset.asset_type.toLowerCase().replaceAll("_", " ")}`
        : null,
      details,
    });
    c.updated_at = new Date().toISOString();
  }
  if (path === "/campaigns" && method === "GET") result = s.campaigns;
  else if (path === "/campaigns" && method === "POST") {
    const n: Campaign = {
      ...(body as Brief),
      id: crypto.randomUUID(),
      status: "DRAFT",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      recommendations: [],
      assets: [],
      launched_at: null,
    };
    s.campaigns.unshift(n);
    audit("CREATED", n, "Campaign brief created.");
    result = n;
  } else if (path === "/audit") result = s.audit;
  else if (parts[0] === "campaigns" && c) {
    const action = parts.slice(2).join("/");
    if (!action && method === "GET") result = c;
    else if (!action && method === "PATCH") {
      if (c.status !== "DRAFT") fail(409, "The brief is locked after strategy generation.");
      Object.assign(c, body);
      audit("EDITED", c, "Event brief updated.");
      result = c;
    } else if (action === "recommendations/generate") {
      if (c.status !== "DRAFT" && c.status !== "RECOMMENDATIONS_READY")
        fail(409, "An approved plan cannot be regenerated.");
      c.recommendations = recommendations(c.budget);
      c.status = "RECOMMENDATIONS_READY";
      audit("GENERATED", c, "Six channel recommendations generated. Demo assumptions only.");
      result = c;
    } else if (action === "recommendations") {
      if (c.status !== "RECOMMENDATIONS_READY") fail(409, "The plan is already approved.");
      c.recommendations = data["recommendations"] as Recommendation[];
      audit("EDITED", c, "Channel allocations updated.");
      result = c;
    } else if (action === "approve-plan") {
      if (c.status !== "RECOMMENDATIONS_READY")
        fail(409, "Generate and save recommendations first.");
      const p = projections(c.recommendations);
      if (
        !c.recommendations.some((r) => r.selected) ||
        p.budget > c.budget ||
        c.recommendations.some((r) => r.allocated_budget < 0)
      )
        fail(422, "Select at least one channel and stay within budget.");
      c.status = "PLAN_APPROVED";
      audit("PLAN_APPROVED", c, "Selected campaign plan explicitly approved.");
      result = c;
    } else if (action === "assets/generate") {
      if (c.status !== "PLAN_APPROVED") fail(409, "Approve the plan before generating assets.");
      c.assets = makeAssets(c);
      c.status = "ASSETS_DRAFTED";
      audit("GENERATED", c, "Draft ads, landing page and registration form generated.");
      result = c;
    } else if (action === "assets") result = c.assets;
    else if (action === "readiness") result = launchReadiness(c);
    else if (action === "launch") {
      if (!launchReadiness(c).ready)
        fail(422, "All required assets must be approved before launch.");
      c.status = "LAUNCHED";
      c.launched_at = new Date().toISOString();
      audit("LAUNCHED", c, "Simulated launch confirmed. No advertising spend occurred.");
      result = c;
    } else if (action === "audit") result = s.audit.filter((a) => a.campaign_id === c.id);
    else fail(404, "Endpoint not found.");
  } else if (parts[0] === "assets") {
    const campaign = s.campaigns.find((c) => c.assets.some((a) => a.id === parts[1]));
    const a = campaign?.assets.find((a) => a.id === parts[1]);
    if (!campaign || !a) fail(404, "Asset not found.");
    if (campaign.status === "LAUNCHED") fail(409, "Launched campaign assets are read-only.");
    const action = parts[2];
    if (method === "PATCH") {
      a.content = data["content"] as Record<string, string>;
      a.status = "DRAFT";
      a.version++;
      audit("EDITED", campaign, "Content changed; previous approval invalidated.", a);
    } else if (action === "regenerate") {
      a.content = { ...a.content };
      if (a.asset_type === "AD") a.content["headline"] = "Discover your next chapter";
      a.status = "DRAFT";
      a.version++;
      audit(
        "REGENERATED",
        campaign,
        "New draft version created; previous approval invalidated.",
        a,
      );
    } else if (action === "approve") {
      a.compliance = validateAsset(a);
      if (a.compliance.some((v) => !v.passed))
        fail(
          422,
          a.compliance
            .filter((v) => !v.passed)
            .map((v) => v.message)
            .join(" "),
        );
      a.status = "APPROVED";
      audit(
        "ASSET_APPROVED",
        campaign,
        "Content explicitly approved after compliance validation.",
        a,
      );
    } else if (action !== "validate") fail(404, "Endpoint not found.");
    a.updated_at = new Date().toISOString();
    a.compliance = validateAsset(a);
    campaign.status = launchReadiness(campaign).checks.every((x) => x.passed)
      ? "READY_TO_LAUNCH"
      : "ASSETS_DRAFTED";
    result = a;
  } else if (path === "/assistant/parse-brief")
    fail(501, "Connect FastAPI to use the AI assistant. Demo mode does not simulate AI responses.");
  else fail(404, "Campaign not found.");
  save(s);
  return result as T;
}
