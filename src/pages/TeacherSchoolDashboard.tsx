import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";

// Legacy Teacher ID + Secret Code dashboard has been retired.
// Teachers now sign in with their own SOMA Konnect account and land on /teacher/employments.
export default function TeacherSchoolDashboard() {
  const navigate = useNavigate();
  useEffect(() => {
    localStorage.removeItem("teacher_active_school");
    localStorage.removeItem("teacher_session_context");
    navigate("/teacher/employments", { replace: true });
  }, [navigate]);
  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}
