import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useCreateMeeting } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeetingsQueryKey, getGetMeetingStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Mic, FileText, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function UploadMeeting() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createMeeting = useCreateMeeting();

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && /\.(mp3|wav|m4a|ogg|webm)$/i.test(file.name)) {
      setAudioFile(file);
    } else {
      toast({ title: "Invalid file", description: "Please upload an mp3, wav, or m4a file.", variant: "destructive" });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setAudioFile(file);
  };

  const handleAudioSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast({ title: "Title required", description: "Please enter a meeting title.", variant: "destructive" });
      return;
    }
    if (!audioFile) {
      toast({ title: "File required", description: "Please select an audio file.", variant: "destructive" });
      return;
    }

    setUploading(true);
    try {
      const meeting = await createMeeting.mutateAsync({ data: { title: title.trim() } });
      queryClient.invalidateQueries({ queryKey: getGetMeetingsQueryKey() });

      const formData = new FormData();
      formData.append("audio", audioFile);

      const response = await fetch(`/api/meetings/${meeting.id}/transcribe`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Transcription failed");
      }

      queryClient.invalidateQueries({ queryKey: getGetMeetingsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
      toast({ title: "Transcription complete!", description: "Your meeting has been transcribed. You can now run AI analysis." });
      navigate(`/meetings/${meeting.id}`);
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message || "Something went wrong", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleTranscriptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast({ title: "Title required", description: "Please enter a meeting title.", variant: "destructive" });
      return;
    }
    if (!transcript.trim()) {
      toast({ title: "Transcript required", description: "Please paste a meeting transcript.", variant: "destructive" });
      return;
    }

    try {
      const meeting = await createMeeting.mutateAsync({ data: { title: title.trim(), transcript: transcript.trim() } });
      queryClient.invalidateQueries({ queryKey: getGetMeetingsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
      toast({ title: "Meeting created!", description: "Your transcript has been saved. Run AI analysis to extract insights." });
      navigate(`/meetings/${meeting.id}`);
    } catch {
      toast({ title: "Failed to create meeting", description: "Please try again.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Upload Meeting</h1>
        <p className="text-muted-foreground mt-1">Upload an audio recording or paste your meeting transcript</p>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="mb-6">
            <Label htmlFor="title" className="text-sm font-medium">Meeting Title</Label>
            <Input
              id="title"
              placeholder="e.g. Q1 Planning Meeting"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <Tabs defaultValue="audio">
            <TabsList className="w-full mb-6">
              <TabsTrigger value="audio" className="flex-1">
                <Mic className="w-4 h-4 mr-2" />
                Upload Audio
              </TabsTrigger>
              <TabsTrigger value="transcript" className="flex-1">
                <FileText className="w-4 h-4 mr-2" />
                Paste Transcript
              </TabsTrigger>
            </TabsList>

            <TabsContent value="audio">
              <form onSubmit={handleAudioSubmit} className="space-y-4">
                <div
                  className={cn(
                    "border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer",
                    isDragging ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-accent/30"
                  )}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                  {audioFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <CheckCircle className="w-10 h-10 text-green-400" />
                      <p className="text-sm font-medium text-foreground">{audioFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(audioFile.size / (1024 * 1024)).toFixed(1)} MB
                      </p>
                      <Button type="button" variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setAudioFile(null); }}>
                        Change file
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-14 h-14 rounded-full bg-primary/15 flex items-center justify-center">
                        <Upload className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Drag and drop your audio file</p>
                        <p className="text-xs text-muted-foreground mt-1">or click to browse</p>
                      </div>
                      <p className="text-xs text-muted-foreground">Supports MP3, WAV, M4A (max 50MB)</p>
                    </div>
                  )}
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg bg-accent/50 border border-border">
                  <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    Audio will be transcribed using AI. This may take 30-90 seconds depending on file length.
                  </p>
                </div>

                <Button type="submit" className="w-full" disabled={uploading || !audioFile || !title.trim()}>
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Uploading & Transcribing...
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 mr-2" />
                      Upload & Transcribe
                    </>
                  )}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="transcript">
              <form onSubmit={handleTranscriptSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="transcript" className="text-sm font-medium">Meeting Transcript</Label>
                  <Textarea
                    id="transcript"
                    placeholder="Paste your meeting transcript here..."
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    className="mt-1.5 min-h-[250px] font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {transcript.length.toLocaleString()} characters
                  </p>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={createMeeting.isPending || !transcript.trim() || !title.trim()}
                >
                  {createMeeting.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4 mr-2" />
                      Save Transcript
                    </>
                  )}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
