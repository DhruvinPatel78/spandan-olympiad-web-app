import { PageShell } from "../../Component/layout";
import { PageHeader } from "../../Component/UI";

const Meetings = () => (
  <PageShell>
    <PageHeader title="Meeting" />
    <p className="text-sm text-ink-muted">No meetings yet.</p>
  </PageShell>
);

export default Meetings;
