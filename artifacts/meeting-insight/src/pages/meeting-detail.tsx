import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMeeting,
  useDeleteMeeting,
  useUpdateActionItem,
  getGetMeetingsQueryKey,
  getGetMeetingStatsQueryKey,
  getGetMeetingQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  AlertTriangle,
  Trash2,
  ArrowLeft,
  User,
  Calendar,
  Hash,
  FileText,
  Lightbulb,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatTimeAgo } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function MeetingDetail() {
  const [, params] = useRoute("/meetings/:id");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const id = parseInt(params?.id ?? "0");

  const { data: meeting, isLoading, refetch } = useGetMeeting(id);
  const deleteMeeting = useDeleteMeeting();
  const updateActionItem = useUpdateActionItem();
  const [analyzing, setAnalyzing] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  const handleAnalyze = async () => {
    if (!meeting?.transcript) {
      toast({ title: "No transcript", description: "Please upload audio or add a transcript first.", variant: "destructive" });
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch(`/api/meetings/${id}/analyze`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Analysis failed");
      }
      await queryClient.invalidateQueries({ queryKey: getGetMeetingQueryKey(id) });
      await queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
      await refetch();
      toast({ title: "Analysis complete!", description: "AI insights have been extracted from your meeting." });
    } catch (err: any) {
      toast({ title: "Analysis failed", description: err.message, variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this meeting? This cannot be undone.")) return;
    await deleteMeeting.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getGetMeetingsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
    navigate("/meetings");
  };

  const handleToggleActionItem = async (itemId: number, currentStatus: string) => {
    await updateActionItem.mutateAsync({
      id: itemId,
      data: { status: currentStatus === "completed" ? "pending" : "completed" },
    });
    queryClient.invalidateQueries({ queryKey: getGetMeetingQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="text-center py-16">
        <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-lg font-semibold text-foreground">Meeting not found</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/meetings")}>
          Back to Meetings
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => navigate("/meetings")}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold text-foreground truncate">{meeting.title}</h1>
            <StatusBadge status={meeting.status} />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {formatDate(meeting.createdAt)} · {formatTimeAgo(meeting.createdAt)}
            {meeting.participants && ` · ${meeting.participants}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {meeting.transcript && (
            <Button onClick={handleAnalyze} disabled={analyzing}>
              {analyzing ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Analyzing...</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" />Run AI Analysis</>
              )}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleDelete} disabled={deleteMeeting.isPending}>
            <Trash2 className="w-4 h-4 text-destructive" />
          </Button>
        </div>
      </div>

      {!meeting.transcript ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="flex items-center gap-3 p-5">
            <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
            <p className="text-sm text-foreground">
              This meeting has no transcript yet.{" "}
              <a href="/upload" className="text-primary hover:underline">
                Upload audio to transcribe it
              </a>
              {" "}or add a transcript manually.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {meeting.summary && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{meeting.summary}</p>
          </CardContent>
        </Card>
      )}

      {meeting.transcript && (
        <Card>
          <Collapsible open={transcriptOpen} onOpenChange={setTranscriptOpen}>
            <CollapsibleTrigger asChild>
              <CardHeader className="pb-3 cursor-pointer hover:bg-accent/30 transition-colors rounded-t-xl">
                <CardTitle className="text-base flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-muted-foreground" />
                    Transcript
                  </span>
                  {transcriptOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0">
                <div className="p-4 bg-muted/30 rounded-lg max-h-80 overflow-y-auto">
                  <p className="text-sm text-foreground font-mono leading-relaxed whitespace-pre-wrap">
                    {meeting.transcript}
                  </p>
                </div>
              </CardContent>
            </CollapsibleContent>
          </Collapsible>
        </Card>
      )}

      {meeting.actionItems && meeting.actionItems.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-primary" />
              Action Items
              <Badge variant="secondary" className="ml-1">{meeting.actionItems.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {meeting.actionItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-accent/30 transition-colors"
                >
                  <button
                    onClick={() => handleToggleActionItem(item.id, item.status)}
                    className={`w-5 h-5 rounded flex-shrink-0 border-2 flex items-center justify-center mt-0.5 transition-colors ${
                      item.status === "completed"
                        ? "bg-green-500 border-green-500"
                        : "border-border hover:border-primary"
                    }`}
                  >
                    {item.status === "completed" && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${item.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"}`}>
                      {item.task}
                    </p>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      {item.assignedTo && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <User className="w-3 h-3" />{item.assignedTo}
                        </span>
                      )}
                      {item.deadline && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="w-3 h-3" />{item.deadline}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${
                    item.status === "completed"
                      ? "bg-green-500/20 text-green-400"
                      : "bg-amber-500/20 text-amber-400"
                  }`}>
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {meeting.decisions && meeting.decisions.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-primary" />
              Decisions
              <Badge variant="secondary" className="ml-1">{meeting.decisions.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {meeting.decisions.map((decision) => (
                <div key={decision.id} className="flex gap-3 p-3 rounded-lg bg-accent/40">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                  <p className="text-sm text-foreground">{decision.decisionText}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {meeting.topics && meeting.topics.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Hash className="w-4 h-4 text-primary" />
              Topics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {meeting.topics.map((topic) => (
                <Badge key={topic.id} variant="secondary" className="px-3 py-1">
                  {topic.topicName}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {meeting.status === "completed" && !meeting.summary && (
        <Card className="border-dashed">
          <CardContent className="text-center py-10">
            <Sparkles className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Run AI analysis to extract insights from this transcript</p>
            <Button className="mt-4" onClick={handleAnalyze} disabled={analyzing}>
              {analyzing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Analyzing...</> : <><Sparkles className="w-4 h-4 mr-2" />Run AI Analysis</>}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
