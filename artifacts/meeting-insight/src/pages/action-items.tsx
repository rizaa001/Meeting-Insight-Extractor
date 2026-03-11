import { useState } from "react";
import { Link } from "wouter";
import { useGetActionItems, useUpdateActionItem, getGetActionItemsQueryKey, getGetMeetingStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckSquare, Clock, User, Calendar, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

type Filter = "all" | "pending" | "completed";

export default function ActionItems() {
  const [filter, setFilter] = useState<Filter>("all");
  const queryClient = useQueryClient();
  const updateActionItem = useUpdateActionItem();

  const { data: allItems, isLoading } = useGetActionItems({});

  const filtered = allItems?.filter((item) => {
    if (filter === "all") return true;
    return item.status === filter;
  }) ?? [];

  const pendingCount = allItems?.filter((i) => i.status === "pending").length ?? 0;
  const completedCount = allItems?.filter((i) => i.status === "completed").length ?? 0;

  const handleToggle = async (id: number, currentStatus: string) => {
    await updateActionItem.mutateAsync({
      id,
      data: { status: currentStatus === "completed" ? "pending" : "completed" },
    });
    queryClient.invalidateQueries({ queryKey: getGetActionItemsQueryKey({}) });
    queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Action Items</h1>
        <p className="text-muted-foreground mt-1">Track all tasks extracted from your meetings</p>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 bg-secondary rounded-lg p-1">
          {(["all", "pending", "completed"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-4 py-1.5 rounded text-sm font-medium transition-colors capitalize",
                filter === f
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f}
              {f === "pending" && pendingCount > 0 && (
                <span className="ml-1.5 text-xs bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full">
                  {pendingCount}
                </span>
              )}
              {f === "completed" && completedCount > 0 && (
                <span className="ml-1.5 text-xs bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full">
                  {completedCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-5">
                <Skeleton className="h-5 w-64 mb-2" />
                <Skeleton className="h-4 w-40" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <CheckSquare className="w-14 h-14 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold text-foreground mb-2">
              {filter === "all" ? "No action items yet" : `No ${filter} action items`}
            </h2>
            <p className="text-muted-foreground text-sm text-center max-w-sm">
              {filter === "all"
                ? "Upload and analyze a meeting to extract action items automatically."
                : `All action items are ${filter === "pending" ? "completed" : "still pending"}.`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => (
            <Card key={item.id} className={item.status === "completed" ? "opacity-70" : ""}>
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <button
                    onClick={() => handleToggle(item.id, item.status)}
                    className={cn(
                      "w-5 h-5 rounded border-2 flex items-center justify-center mt-0.5 flex-shrink-0 transition-colors",
                      item.status === "completed"
                        ? "bg-green-500 border-green-500"
                        : "border-border hover:border-primary"
                    )}
                  >
                    {item.status === "completed" && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-sm font-medium",
                      item.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"
                    )}>
                      {item.task}
                    </p>
                    <div className="flex items-center gap-4 mt-1.5 flex-wrap">
                      {item.assignedTo && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <User className="w-3 h-3" />
                          {item.assignedTo}
                        </span>
                      )}
                      {item.deadline && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {item.deadline}
                        </span>
                      )}
                      {item.meetingTitle && (
                        <Link
                          href={`/meetings/${item.meetingId}`}
                          className="flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {item.meetingTitle}
                        </Link>
                      )}
                    </div>
                  </div>
                  <span className={cn(
                    "text-xs px-2 py-0.5 rounded-full flex-shrink-0",
                    item.status === "completed"
                      ? "bg-green-500/20 text-green-400"
                      : "bg-amber-500/20 text-amber-400"
                  )}>
                    {item.status}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
