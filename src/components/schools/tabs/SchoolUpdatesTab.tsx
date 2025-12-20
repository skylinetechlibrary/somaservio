import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, Calendar, Newspaper, GraduationCap } from 'lucide-react';
import { format } from 'date-fns';
import type { SchoolUpdate } from '../types';

interface SchoolUpdatesTabProps {
  updates: SchoolUpdate[];
}

const SchoolUpdatesTab = ({ updates }: SchoolUpdatesTabProps) => {
  const typeIcons = {
    announcement: Bell,
    event: Calendar,
    news: Newspaper,
    academic: GraduationCap,
  };

  const typeColors = {
    announcement: 'bg-blue-500',
    event: 'bg-green-500',
    news: 'bg-purple-500',
    academic: 'bg-orange-500',
  };

  if (updates.length === 0) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <Bell className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-semibold mb-2">No Updates Yet</h3>
        <p className="text-muted-foreground">
          Check back later for school announcements and news.
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="space-y-4">
        {updates.map((update) => {
          const Icon = typeIcons[update.update_type as keyof typeof typeIcons] || Bell;
          const colorClass = typeColors[update.update_type as keyof typeof typeColors] || 'bg-gray-500';

          return (
            <Card key={update.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-full ${colorClass} text-white`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{update.title}</CardTitle>
                      <CardDescription>
                        {format(new Date(update.created_at), 'MMMM d, yyyy')}
                        {update.event_date && (
                          <span className="ml-2">
                            Event: {format(new Date(update.event_date), 'MMMM d, yyyy')}
                          </span>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className="capitalize">
                    {update.update_type}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {update.image_url && (
                  <img
                    src={update.image_url}
                    alt={update.title}
                    className="w-full h-48 object-cover rounded-lg mb-4"
                  />
                )}
                <p className="text-muted-foreground whitespace-pre-line">
                  {update.content}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default SchoolUpdatesTab;
