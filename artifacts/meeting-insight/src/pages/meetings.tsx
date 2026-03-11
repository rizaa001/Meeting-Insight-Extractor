import { Link } from "wouter";
import { useGetMeetings } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Video, Upload, Calendar, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatTimeAgo, formatDate } from "@/lib/utils";

export default function Meetings() {
  const { data: meetings, isLoading } = useGetMeetings();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Meetings</h1>
          <p className="text-muted-foreground mt-1">
            {meetings ? `${meetings.length} meeting${meetings.length !== 1 ? "s" : ""} total` : "All your meetings"}
          </p>
        </div>
        <Link href="/upload">
          <Button asChild>
            <span>
              <Upload className="w-4 h-4 mr-2" />
              Upload Meeting
            </span>
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-5">
                <Skeleton className="h-5 w-64 mb-2" />
                <Skeleton className="h-4 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !meetings || meetings.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Video className="w-16 h-16 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold text-foreground mb-2">No meetings yet</h2>
            <p className="text-muted-foreground text-sm mb-6 text-center max-w-sm">
              Upload your first meeting recording or paste a transcript to get started with AI-powered insights.
            </p>
            <Link href="/upload">
              <Button asChild>
                <span>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Your First Meeting
                </span>
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {meetings.map((meeting) => (
            <Link key={meeting.id} href={`/meetings/${meeting.id}`} className="block">
              <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/15 flex items-center justify-center flex-shrink-0">
                      <Video className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="text-sm font-semibold text-foreground truncate">{meeting.title}</h3>
                        <StatusBadge status={meeting.status} />
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {formatDate(meeting.createdAt)}
                        </span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground">{formatTimeAgo(meeting.createdAt)}</span>
                        {meeting.participants && (
                          <>
                            <span className="text-xs text-muted-foreground">·</span>
                            <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                              {meeting.participants}
                            </span>
                          </>
                        )}
                      </div>
                      {meeting.summary && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{meeting.summary}</p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
