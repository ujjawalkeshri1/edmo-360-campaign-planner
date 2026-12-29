import { useState } from "react";
import {
  Palette,
  Plus,
  Pencil,
  RotateCcw,
  Check,
  ShieldCheck,
  Globe,
  FileText,
  ArrowRight,
  AlertTriangle,
  Monitor,
  Smartphone,
  ExternalLink,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ConfirmDialog, StatusBadge, EmptyState } from "@/components/common";
import { ChannelIcon } from "@/features/strategy";
import { validateAsset, dateLabel, characterCount } from "@/features/rules";
import { useWorkspace } from "@/features/workspace";
import { api } from "@/services/api";
import type { Asset, Campaign } from "@/types/campaign";
export const assetTitle = (a: Asset) =>
  a.asset_type === "AD"
    ? `${a.channel} ad`
    : a.asset_type === "LANDING_PAGE"
      ? "Event landing page"
      : "Registration form";
export function AssetCard({ asset, campaign }: { asset: Asset; campaign: Campaign }) {
  const { act, busy } = useWorkspace();
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState<"approve" | "regenerate" | null>(null);
  const checks = asset.compliance.length ? asset.compliance : validateAsset(asset);
  const violations = checks.filter((c) => !c.passed);
  const launched = campaign.status === "LAUNCHED";
  return (
    <article className="asset-card">
      <div className="asset-card-heading">
        <span className="asset-type-icon">
          {asset.asset_type === "AD" ? (
            <ChannelIcon channel={asset.channel} />
          ) : asset.asset_type === "LANDING_PAGE" ? (
            <Globe size={20} />
          ) : (
            <FileText size={20} />
          )}
        </span>
        <div>
          <h3>{assetTitle(asset)}</h3>
          <small>
            {asset.asset_type.replaceAll("_", " ")} · Version {asset.version}
          </small>
        </div>
        <StatusBadge status={asset.status} />
      </div>
      <div className="asset-content-preview">
        {asset.asset_type === "REGISTRATION_FORM" ? (
          <>
            <strong>Simple. Welcoming. Built for your event.</strong>
            <p>
              {["first_name", "last_name", "email", "program_interest"]
                .filter((k) => asset.content[k] === "true")
                .map((k) => k.replaceAll("_", " "))
                .join(" · ")}
            </p>
            <span>
              <Mail size={13} />
              {asset.content["email_consent"] === "true"
                ? "Explicit email consent included"
                : "Email consent missing"}
            </span>
          </>
        ) : (
          <>
            <strong>{asset.content["headline"] ?? asset.content["hero_title"]}</strong>
            <p>{asset.content["description"]}</p>
            <span>
              {asset.content["call_to_action"] ?? "Register now"} <ArrowRight size={12} />
            </span>
          </>
        )}
      </div>
      <div className={`asset-compliance ${violations.length ? "invalid" : ""}`}>
        {violations.length ? <AlertTriangle size={14} /> : <ShieldCheck size={14} />}{" "}
        {violations.length
          ? `${violations.length} blocking violation${violations.length > 1 ? "s" : ""}`
          : "All compliance checks passed"}
        <button
          disabled={busy}
          onClick={() => void act(() => api.validateAsset(asset.id), "Compliance check completed.")}
        >
          Recheck
        </button>
      </div>
      <div className="asset-card-footer">
        <small>Updated {dateLabel(asset.updated_at)}</small>
        <div>
          <Button variant="outline" size="sm" onClick={() => setEdit(true)}>
            <Pencil size={13} />
            {launched ? "View" : "Edit"}
          </Button>
          {!launched && (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Regenerate ${assetTitle(asset)}`}
                disabled={busy}
                onClick={() => setConfirm("regenerate")}
              >
                <RotateCcw size={15} />
              </Button>
              <Button
                size="sm"
                disabled={busy || asset.status === "APPROVED"}
                onClick={() => setConfirm("approve")}
              >
                <Check size={13} />
                {asset.status === "APPROVED" ? "Approved" : "Approve"}
              </Button>
            </>
          )}
        </div>
      </div>
      <AssetEditor
        key={`${asset.id}-${asset.version}`}
        asset={asset}
        campaign={campaign}
        open={edit}
        onOpenChange={setEdit}
      />
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={() => setConfirm(null)}
        title={
          confirm === "approve"
            ? `Approve ${assetTitle(asset)}?`
            : `Regenerate ${assetTitle(asset)}?`
        }
        description={
          confirm === "approve"
            ? "The backend will check this version for compliance before recording your explicit approval."
            : "A new draft version will be created. Any existing approval will be removed."
        }
        busy={busy}
        confirmText={confirm === "approve" ? "Approve asset" : "Regenerate asset"}
        onConfirm={() =>
          void act(
            async () => {
              const a =
                confirm === "approve"
                  ? await api.approveAsset(asset.id, asset.version)
                  : await api.regenerateAsset(asset.id);
              setConfirm(null);
              return a;
            },
            confirm === "approve"
              ? "Asset approved."
              : "New draft generated. Previous approval removed.",
          )
        }
      />
    </article>
  );
}
export function CampaignAssets({ campaign }: { campaign: Campaign }) {
  const { act, busy } = useWorkspace();
  return (
    <>
      <div className="wizard-section-heading">
        <span className="section-icon">
          <Palette size={20} />
        </span>
        <div>
          <h2>Creative that makes a connection</h2>
          <p>Review channel-ready ads, your landing page, and the registration experience.</p>
        </div>
        <span className="subtle-chip">{campaign.assets.length} assets</span>
      </div>
      {campaign.assets.length === 0 ? (
        <EmptyState
          icon={<Palette size={28} />}
          title="Your plan is approved. Let’s bring it to life."
          description="Generate one ad per selected channel, a landing page, and an explicit-consent registration form."
        >
          <Button
            disabled={busy || campaign.status !== "PLAN_APPROVED"}
            onClick={() =>
              void act(
                () => api.generateAssets(campaign.id),
                "Creative assets generated as drafts.",
              )
            }
          >
            <Plus size={16} />
            {busy ? "Generating…" : "Generate creative assets"}
          </Button>
        </EmptyState>
      ) : (
        <div className="asset-grid">
          {campaign.assets.map((a) => (
            <AssetCard key={a.id} asset={a} campaign={campaign} />
          ))}
        </div>
      )}
    </>
  );
}
function AssetEditor({
  asset,
  campaign,
  open,
  onOpenChange,
}: {
  asset: Asset;
  campaign: Campaign;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { act, busy } = useWorkspace();
  const [content, setContent] = useState(asset.content);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const draft = { ...asset, content };
  const checks = validateAsset(draft);
  const locked = campaign.status === "LAUNCHED";
  const change = (key: string, value: string) => setContent({ ...content, [key]: value });
  let fields: string[] = [];
  if (asset.asset_type === "AD") fields = ["headline", "description", "call_to_action"];
  if (asset.asset_type === "LANDING_PAGE")
    fields = [
      "hero_title",
      "subtitle",
      "description",
      "event_details",
      "program_details",
      "benefits",
      "call_to_action",
    ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="asset-editor-dialog">
        <DialogHeader>
          <DialogTitle>{assetTitle(asset)}</DialogTitle>
          <DialogDescription>
            Version {asset.version} ·{" "}
            {locked
              ? "Launched content is read-only."
              : "Saving a change removes the previous approval."}
          </DialogDescription>
        </DialogHeader>
        <div className="editor-layout">
          <div className="editor-fields">
            {fields.map((f) => (
              <div className="form-field" key={f}>
                <label htmlFor={`${asset.id}-${f}`}>
                  {f.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())}
                </label>
                {["description", "benefits", "program_details"].includes(f) ? (
                  <Textarea
                    id={`${asset.id}-${f}`}
                    disabled={locked}
                    value={content[f] ?? ""}
                    onChange={(e) => change(f, e.target.value)}
                    rows={3}
                  />
                ) : (
                  <Input
                    id={`${asset.id}-${f}`}
                    disabled={locked}
                    value={content[f] ?? ""}
                    onChange={(e) => change(f, e.target.value)}
                  />
                )}{" "}
                {asset.channel === "Google Search" && ["headline", "description"].includes(f) && (
                  <small
                    className={
                      characterCount(content[f] ?? "") > (f === "headline" ? 30 : 90)
                        ? "field-error"
                        : ""
                    }
                  >
                    {characterCount(content[f] ?? "")} / {f === "headline" ? 30 : 90} characters
                  </small>
                )}
              </div>
            ))}
            {asset.asset_type === "REGISTRATION_FORM" && (
              <>
                <h3>Registration fields</h3>
                <p className="muted">Preview only. No real student data is collected.</p>
                {["first_name", "last_name", "email", "program_interest", "email_consent"].map(
                  (f) => (
                    <label className="checkbox-row" key={f}>
                      <Checkbox
                        disabled={locked}
                        aria-label={`Include ${f.replaceAll("_", " ")}`}
                        checked={content[f] === "true"}
                        onCheckedChange={(v) => change(f, String(v === true))}
                      />
                      {f.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())}
                    </label>
                  ),
                )}
                <div className="info-box">
                  The email-consent checkbox is always unchecked by default.
                </div>
              </>
            )}
            <div className="editor-checks">
              {checks.map((c) => (
                <div className={c.passed ? "check-pass" : "check-fail"} key={c.name}>
                  {c.passed ? <Check size={14} /> : <AlertTriangle size={14} />}
                  <span>{c.passed ? c.name : c.message}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="editor-preview">
            <div className="preview-toolbar">
              <span>LIVE PREVIEW</span>
              <div>
                <button
                  aria-label="Desktop preview"
                  className={device === "desktop" ? "active" : ""}
                  onClick={() => setDevice("desktop")}
                >
                  <Monitor size={16} />
                </button>
                <button
                  aria-label="Mobile preview"
                  className={device === "mobile" ? "active" : ""}
                  onClick={() => setDevice("mobile")}
                >
                  <Smartphone size={16} />
                </button>
              </div>
            </div>
            <div className={`preview-canvas ${device === "mobile" ? "preview-mobile" : ""}`}>
              {asset.asset_type === "LANDING_PAGE" ? (
                <LandingPreview content={content} />
              ) : asset.asset_type === "REGISTRATION_FORM" ? (
                <RegistrationPreview content={content} />
              ) : (
                <AdPreview channel={asset.channel} content={content} />
              )}
            </div>
          </div>
        </div>
        <div className="editor-footer">
          <span>Draft preview only · Not published</span>
          <div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            {!locked && (
              <Button
                disabled={busy}
                onClick={() =>
                  void act(async () => {
                    const a = await api.updateAsset(asset.id, content);
                    onOpenChange(false);
                    return a;
                  }, "Content saved as a draft. Previous approval removed.")
                }
              >
                <Check size={15} />
                Save changes
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
function LandingPreview({ content }: { content: Record<string, string> }) {
  return (
    <div className="landing-preview">
      <header>
        <span className="university-logo">CU</span>
        <strong>
          Connected
          <br />
          University
        </strong>
        <span>Discover your future</span>
      </header>
      <div className="landing-hero">
        <span className="eyebrow">YOUR NEXT CHAPTER</span>
        <h2>{content["hero_title"]}</h2>
        <p>{content["subtitle"]}</p>
        <span className="landing-date">{content["event_details"]}</span>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget
              .closest(".landing-preview")
              ?.querySelector(".landing-preview-cta")
              ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }}
        >
          {content["call_to_action"]} <ArrowRight size={14} />
        </button>
        <div className="landing-shape" aria-hidden="true">
          CU
        </div>
      </div>
      <section>
        <span className="eyebrow">EXPLORE WHAT’S POSSIBLE</span>
        <h3>{content["program_details"]}</h3>
        <p>{content["description"]}</p>
        <div className="landing-benefits">
          {(content["benefits"] ?? "").split("\n").map((b, i) => (
            <div key={i}>
              <Check size={16} />
              {b}
            </div>
          ))}
        </div>
      </section>
      <div className="landing-preview-cta">
        <strong>Your future deserves a conversation.</strong>
        <p>Registration experience preview · No data is collected.</p>
      </div>
      <footer>Connected University · Fictional event preview</footer>
    </div>
  );
}
function RegistrationPreview({ content }: { content: Record<string, string> }) {
  return (
    <div className="registration-preview">
      <span className="university-logo">CU</span>
      <h2>Let’s take the next step.</h2>
      <p>Reserve your place at our upcoming event.</p>
      {["first_name", "last_name", "email", "program_interest"]
        .filter((f) => content[f] === "true")
        .map((f) => (
          <div className="form-field" key={f}>
            <label>{f.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())}</label>
            <Input
              aria-label={`Preview ${f.replaceAll("_", " ")}`}
              readOnly
              placeholder={
                f === "email"
                  ? "you@example.com"
                  : f === "program_interest"
                    ? "Your program"
                    : "Your name"
              }
            />
          </div>
        ))}
      {content["email_consent"] === "true" && (
        <label className="checkbox-row consent-preview">
          <Checkbox aria-label="Preview email consent" />
          <span>
            I agree to receive event information and marketing emails from Connected University. I
            can unsubscribe at any time.
          </span>
        </label>
      )}
      <Button disabled>Register · Preview only</Button>
      <small>No real student information is collected.</small>
    </div>
  );
}
function AdPreview({ channel, content }: { channel: string; content: Record<string, string> }) {
  if (channel === "Google Search")
    return (
      <div className="search-ad-preview">
        <span>Sponsored · Connected University</span>
        <small>connected-university.example › events</small>
        <h3>{content["headline"]}</h3>
        <p>{content["description"]}</p>
        <strong>{content["call_to_action"]}</strong>
        <span className="ad-preview-note">Google Search draft preview · Not published</span>
      </div>
    );
  return (
    <div className="social-ad-preview">
      <header>
        <span className="university-logo">CU</span>
        <div>
          <strong>Connected University</strong>
          <small>Sponsored · {channel} draft</small>
        </div>
      </header>
      <p>{content["description"]}</p>
      <div className="social-ad-visual">
        <span>CONNECTED UNIVERSITY</span>
        <h2>{content["headline"]}</h2>
        <span>Learning without limits.</span>
        <div className="social-visual-line" />
      </div>
      <div className="social-ad-cta">
        <div>
          <small>CONNECTED-UNIVERSITY.EXAMPLE</small>
          <strong>{content["headline"]}</strong>
        </div>
        <span>{content["call_to_action"]}</span>
      </div>
      <footer>Draft preview only. This advertisement has not been published.</footer>
    </div>
  );
}
