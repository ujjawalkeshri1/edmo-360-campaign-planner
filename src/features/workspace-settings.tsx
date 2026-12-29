import { useEffect, useState } from "react";
import { Building2, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/features/workspace";
import { api } from "@/services/api";

export function WorkspaceSettings() {
  const { act, busy, user } = useWorkspace();
  const [institution, setInstitution] = useState(user?.workspace?.institution_name ?? "");
  const [workspace, setWorkspace] = useState(user?.workspace?.workspace_name ?? "");

  useEffect(() => {
    void api
      .currentWorkspace()
      .then((current) => {
        setInstitution(current.institution_name);
        setWorkspace(current.workspace_name);
      })
      .catch(() => undefined);
  }, []);

  const owner = user?.workspace?.is_owner === true;
  return (
    <main className="page-container">
      <div className="page-heading">
        <div>
          <span className="eyebrow">WORKSPACE SETTINGS</span>
          <h1>Workspace details</h1>
          <p>Manage the institution and workspace identity used in this tenant.</p>
        </div>
      </div>
      <section className="settings-card">
        <div className="settings-card-heading">
          <span className="section-icon">
            <Building2 size={20} />
          </span>
          <div>
            <h2>Organization profile</h2>
            <p>{owner ? "Owner permissions" : "View-only membership"}</p>
          </div>
        </div>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="settings-institution">Institution name</label>
            <Input
              id="settings-institution"
              disabled={!owner}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="settings-workspace">Workspace name</label>
            <Input
              id="settings-workspace"
              disabled={!owner}
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
            />
          </div>
        </div>
        <div className="info-box">
          <ShieldCheck size={16} /> Membership: {user?.membership_role ?? "MARKETING"}
          {owner ? " · Workspace owner" : ""}
        </div>
        {owner && (
          <Button
            disabled={busy}
            onClick={() =>
              void act(
                () =>
                  api.updateWorkspace({ institution_name: institution, workspace_name: workspace }),
                "Workspace settings saved.",
              )
            }
          >
            <Save size={15} /> Save settings
          </Button>
        )}
      </section>
    </main>
  );
}
