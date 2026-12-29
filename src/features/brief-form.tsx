import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Sparkles, ArrowRight, Save, CalendarDays, Target, Wallet } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useWorkspace } from "@/features/workspace";
import { api } from "@/services/api";
import { briefSchema } from "@/features/rules";
import { exampleBrief } from "@/mocks/adapter";
import { SelectControl } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Brief, Campaign } from "@/types/campaign";
const blank: Brief = {
  event_type: "",
  program: "",
  event_title: "",
  event_date: "",
  event_time: "",
  time_zone: "America/New_York",
  target_audience: "",
  registration_goal: 200,
  budget: 4000,
};
export function BriefForm({ campaign }: { campaign?: Campaign }) {
  const { act, busy } = useWorkspace();
  const navigate = useNavigate();
  const {
    register,
    control,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<Brief>({ resolver: zodResolver(briefSchema), defaultValues: campaign ?? blank });
  async function submit(b: Brief, continueNext: boolean) {
    const result = await act(
      async () => {
        const c = campaign ? await api.update(campaign.id, b) : await api.create(b);
        return continueNext ? api.generateRecommendations(c.id) : c;
      },
      continueNext ? "Campaign strategy generated." : "Campaign draft saved.",
    );
    if (result) void navigate({ to: "/campaigns/$id", params: { id: result.id } });
  }
  const selectField = (
    name: "event_type" | "program" | "time_zone",
    label: string,
    options: string[],
  ) => (
    <div className="form-field">
      <label htmlFor={name}>
        {label} <span>*</span>
      </label>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <SelectControl
            value={field.value}
            onChange={field.onChange}
            options={options}
            label={label}
          />
        )}
      />
      {errors[name] && <span className="field-error">{errors[name]?.message}</span>}
    </div>
  );
  return (
    <form className="brief-form" onSubmit={handleSubmit((b) => submit(b, true))}>
      <div className="wizard-section-heading">
        <span className="section-icon">
          <CalendarDays size={20} />
        </span>
        <div>
          <h2>Tell us about your event</h2>
          <p>A thoughtful brief is the foundation of a great campaign.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => reset(exampleBrief)}>
          <Sparkles size={14} />
          Use example brief
        </Button>
      </div>
      <div className="form-grid">
        {selectField("event_type", "Event type", [
          "Webinar",
          "Open House",
          "Information Session",
          "Campus Tour",
          "Application Workshop",
          "Virtual Recruitment Event",
        ])}
        {selectField("program", "Program", [
          "Online MBA",
          "MS Computer Science",
          "Undergraduate Business",
          "Data Science",
          "Engineering",
          "Other",
        ])}
        <div className="form-field full">
          <label htmlFor="event_title">
            Event title <span>*</span>
          </label>
          <Input
            id="event_title"
            {...register("event_title")}
            placeholder="e.g. Discover your future: Online MBA"
          />
          {errors.event_title && <span className="field-error">{errors.event_title.message}</span>}
        </div>
        <div className="form-field">
          <label htmlFor="event_date">
            Event date <span>*</span>
          </label>
          <Input id="event_date" type="date" {...register("event_date")} />
          {errors.event_date && <span className="field-error">{errors.event_date.message}</span>}
        </div>
        <div className="form-field">
          <label htmlFor="event_time">
            Event time <span>*</span>
          </label>
          <Input id="event_time" type="time" {...register("event_time")} />
          {errors.event_time && <span className="field-error">{errors.event_time.message}</span>}
        </div>
        {selectField("time_zone", "Time zone", [
          "America/New_York",
          "America/Chicago",
          "America/Los_Angeles",
          "Europe/London",
          "Asia/Kolkata",
          "UTC",
        ])}
        <div className="form-field">
          <label htmlFor="registration_goal">
            Registration goal <span>*</span>
          </label>
          <div className="input-with-icon">
            <Target size={16} />
            <Input
              id="registration_goal"
              type="number"
              {...register("registration_goal", { valueAsNumber: true })}
            />
          </div>
          {errors.registration_goal && (
            <span className="field-error">{errors.registration_goal.message}</span>
          )}
        </div>
        <div className="form-field full">
          <label htmlFor="target_audience">
            Target audience <span>*</span>
          </label>
          <Textarea
            id="target_audience"
            {...register("target_audience")}
            placeholder="Who would you like to reach? Include interests, career stage, or location."
            rows={3}
          />
          {errors.target_audience && (
            <span className="field-error">{errors.target_audience.message}</span>
          )}
        </div>
        <div className="form-field full budget-field">
          <label htmlFor="budget">
            Paid advertising budget (USD) <span>*</span>
          </label>
          <div className="input-with-icon">
            <Wallet size={16} />
            <Input id="budget" type="number" {...register("budget", { valueAsNumber: true })} />
          </div>
          <small>Your selected channel allocations must stay within this amount.</small>
          {errors.budget && <span className="field-error">{errors.budget.message}</span>}
        </div>
      </div>
      <div className="form-actions">
        <span className="muted">You can save your brief and come back later.</span>
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={handleSubmit((b) => submit(b, false))}
          >
            <Save size={15} />
            Save draft
          </Button>
          <Button disabled={busy} type="submit">
            {busy ? "Saving…" : "Generate strategy"}
            <ArrowRight size={15} />
          </Button>
        </div>
      </div>
    </form>
  );
}
