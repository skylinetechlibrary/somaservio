import ShareButton from "@/components/share/ShareButton";

interface Resource {
  id: string;
  title: string;
  class_level?: string;
  resource_type?: string;
  subject?: string;
  term?: string;
  description?: string | null;
  thumbnail_path?: string | null;
}

interface ResourceShareProps {
  resource: Resource;
}

/** Resource sharing through the universal SOMA KONNECT share engine. */
const ResourceShare = ({ resource }: ResourceShareProps) => (
  <ShareButton type="resource" row={resource} variant="ghost" size="sm" />
);

export default ResourceShare;
