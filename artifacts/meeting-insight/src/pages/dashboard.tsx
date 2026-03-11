import { Link, useLocation } from "wouter";
import { useGetMeetingStats, useGetMeetings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Video, CheckSquare, Clock, AlertCircle } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatTimeAgo } from "@/lib/utils";

function StatCard({ title, value, icon: Icon, color }: {
  title: string;
  value: number | undefined;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-6">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          {value === undefined ? (
            <Skeleton className="h-8 w-16 mt-1" />
          ) : (
            <p className="text-3xl font-bold text-foreground">{value}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetMeetingStats();
  const { data: meetings, isLoading: meetingsLoading } = useGetMeetings();

  const recentMeetings = meetings?.slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Overview of your meeting insights</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Total Meetings"
          value={stats?.totalMeetings}
          icon={Video}
          color="bg-primary/15 text-primary"
        />
        <StatCard
          title="Pending Action Items"
          value={stats?.pendingActionItems}
          icon={Clock}
          color="bg-amber-500/15 text-amber-400"
        />
        <StatCard
          title="Completed Action Items"
          value={stats?.completedActionItems}
          icon={CheckSquare}
          color="bg-green-500/15 text-green-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Meetings</CardTitle>
          </CardHeader>
          <CardContent>
            {meetingsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : recentMeetings.length === 0 ? (
              <div className="text-center py-8">
                <Video className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No meetings yet</p>
                <Link href="/upload" className="text-sm text-primary hover:underline mt-1 inline-block">
                  Upload your first meeting
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {recentMeetings.map((meeting) => (
                  <Link
                    key={meeting.id}
                    href={`/meetings/${meeting.id}`}
                    className="flex items-center justify-between p-3 rounded-lg hover:bg-accent transition-colors border border-transparent hover:border-border"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{meeting.title}</p>
                      <p className="text-xs text-muted-foreground">{formatTimeAgo(meeting.createdAt)}</p>
                    </div>
                    <StatusBadge status={meeting.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Decisions</CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : !stats?.recentDecisions || stats.recentDecisions.length === 0 ? (
              <div className="text-center py-8">
                <AlertCircle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No decisions extracted yet</p>
                <p className="text-xs text-muted-foreground mt-1">Upload and analyze a meeting to see decisions</p>
              </div>
            ) : (
              <div className="space-y-2">
                {stats.recentDecisions.map((decision) => (
                  <div key={decision.id} className="flex gap-3 p-3 rounded-lg bg-accent/50">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                    <p className="text-sm text-foreground">{decision.decisionText}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
