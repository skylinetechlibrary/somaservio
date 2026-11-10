import { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/index.css";
import { useAssessmentScope } from "@/hooks/useAssessmentScope";
import AssessmentScopeFields, { emptyScope } from "@/components/teacher/AssessmentScopeFields";

const cls = [{ id: "x", name: "Primary Five", subject_ids: [] }];
function App() {
  const [scope, setScope] = useState(emptyScope());
  const c = useAssessmentScope({ schoolId: "4c32978a-4e37-4d61-a14b-471b9c020868", classes: cls, subject: scope.subject, term: scope.term, theme: scope.theme });
  return (
    <div className="mx-auto max-w-3xl rounded-xl border bg-background p-4 m-3">
      <div className="grid min-w-0 gap-3 sm:grid-cols-6">
        <AssessmentScopeFields value={scope} onChange={setScope} subjects={c.subjects} themes={c.themes} topics={c.topics} loadingSubjects={c.loadingSubjects} loadingTopics={c.loadingTopics} />
      </div>
      <pre data-testid="state" className="mt-4 whitespace-pre-wrap text-xs">{JSON.stringify(scope)}</pre>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider>);
