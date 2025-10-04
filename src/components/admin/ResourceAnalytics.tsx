import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { TrendingUp, Download, FileText, CheckCircle, XCircle, Clock } from "lucide-react";

interface AnalyticsData {
  totalResources: number;
  pendingResources: number;
  approvedResources: number;
  rejectedResources: number;
  totalDownloads: number;
  topDownloadedResources: { title: string; download_count: number }[];
  resourcesByType: { type: string; count: number }[];
  resourcesByClass: { class_level: string; count: number }[];
}

const ResourceAnalytics = () => {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      // Fetch all resources
      const { data: resources } = await supabase
        .from('resources')
        .select('*');

      if (!resources) {
        setLoading(false);
        return;
      }

      // Calculate analytics
      const totalResources = resources.length;
      const pendingResources = resources.filter(r => r.status === 'pending').length;
      const approvedResources = resources.filter(r => r.status === 'approved').length;
      const rejectedResources = resources.filter(r => r.status === 'rejected').length;
      const totalDownloads = resources.reduce((sum, r) => sum + (r.download_count || 0), 0);

      // Top downloaded resources
      const topDownloadedResources = resources
        .filter(r => r.status === 'approved')
        .sort((a, b) => (b.download_count || 0) - (a.download_count || 0))
        .slice(0, 5)
        .map(r => ({ title: r.title, download_count: r.download_count || 0 }));

      // Resources by type
      const typeCount: Record<string, number> = {};
      resources.forEach(r => {
        const type = r.resource_type.replace(/_/g, ' ');
        typeCount[type] = (typeCount[type] || 0) + 1;
      });
      const resourcesByType = Object.entries(typeCount)
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count);

      // Resources by class
      const classCount: Record<string, number> = {};
      resources.forEach(r => {
        const classLevel = r.class_level.replace(/_/g, ' ').toUpperCase();
        classCount[classLevel] = (classCount[classLevel] || 0) + 1;
      });
      const resourcesByClass = Object.entries(classCount)
        .map(([class_level, count]) => ({ class_level, count }))
        .sort((a, b) => b.count - a.count);

      setAnalytics({
        totalResources,
        pendingResources,
        approvedResources,
        rejectedResources,
        totalDownloads,
        topDownloadedResources,
        resourcesByType,
        resourcesByClass,
      });
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Resources</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.totalResources}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.pendingResources}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.approvedResources}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.rejectedResources}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Downloads</CardTitle>
            <Download className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.totalDownloads.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Avg Downloads</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {analytics.approvedResources > 0
                ? (analytics.totalDownloads / analytics.approvedResources).toFixed(1)
                : 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Resources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top Downloaded Resources</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.topDownloadedResources.length > 0 ? (
              <div className="space-y-3">
                {analytics.topDownloadedResources.map((resource, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{resource.title}</p>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Download className="h-3 w-3" />
                      {resource.download_count}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No downloads yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resources by Type</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analytics.resourcesByType.map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <span className="text-sm font-medium capitalize">{item.type}</span>
                  <span className="text-sm text-muted-foreground">{item.count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Resources by Class */}
      <Card>
        <CardHeader>
          <CardTitle>Resources by Class Level</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {analytics.resourcesByClass.map((item, index) => (
              <div key={index} className="flex flex-col items-center p-4 bg-muted/50 rounded-lg">
                <span className="text-sm font-medium">{item.class_level}</span>
                <span className="text-2xl font-bold text-primary">{item.count}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ResourceAnalytics;
