import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const SavedJobs = () => {
  const navigate = useNavigate();
  useEffect(() => { navigate("/my-applications", { replace: true }); }, [navigate]);
  return null;
};

export default SavedJobs;
