"use client";

import { useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { ActionItem, Blocker, TimelineEvent, FileRecord } from "@/types/dashboard";
import { analyzeFile, validateFileName } from "@/lib/file-routing";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Plus, FileText, AlertCircle, Calendar, Target } from "lucide-react";

interface IntakePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: string;
}

export function IntakePanel({ open, onOpenChange, defaultTab = "action" }: IntakePanelProps) {
  const { projects, addActionItem, addBlocker, addTimelineEvent, addFile } = useDashboard();

  const generateId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Action Item Form
  const [actionTitle, setActionTitle] = useState("");
  const [actionProject, setActionProject] = useState("");
  const [actionPriority, setActionPriority] = useState("2");
  const [actionDueDate, setActionDueDate] = useState("");
  const [actionNote, setActionNote] = useState("");

  // Blocker Form
  const [blockerTitle, setBlockerTitle] = useState("");
  const [blockerProject, setBlockerProject] = useState("");
  const [blockerSeverity, setBlockerSeverity] = useState("medium");
  const [blockerDueDate, setBlockerDueDate] = useState("");
  const [blockerNextAction, setBlockerNextAction] = useState("");

  // Event Form
  const [eventTitle, setEventTitle] = useState("");
  const [eventProject, setEventProject] = useState("");
  const [eventType, setEventType] = useState("meeting");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [eventCritical, setEventCritical] = useState(false);

  // File Form
  const [fileName, setFileName] = useState("");
  const [fileProject, setFileProject] = useState("");
  const [fileType, setFileType] = useState("pdf");
  const [fileAnalysis, setFileAnalysis] = useState<Partial<FileRecord> | null>(null);

  const handleFileNameChange = (name: string) => {
    setFileName(name);
    if (name.trim()) {
      const analysis = analyzeFile(name);
      setFileAnalysis(analysis);
      if (analysis.linkedProjectId && !fileProject) {
        setFileProject(analysis.linkedProjectId);
      }
    } else {
      setFileAnalysis(null);
    }
  };

  const resetForms = () => {
    setActionTitle("");
    setActionProject("");
    setActionPriority("2");
    setActionDueDate("");
    setActionNote("");

    setBlockerTitle("");
    setBlockerProject("");
    setBlockerSeverity("medium");
    setBlockerDueDate("");
    setBlockerNextAction("");

    setEventTitle("");
    setEventProject("");
    setEventType("meeting");
    setEventDate("");
    setEventTime("");
    setEventCritical(false);

    setFileName("");
    setFileProject("");
    setFileType("pdf");
    setFileAnalysis(null);
  };

  const handleSubmitAction = () => {
    if (!actionTitle.trim()) return;

    const newAction: ActionItem = {
      id: generateId("act"),
      title: actionTitle.trim(),
      source: "manual",
      priority: parseInt(actionPriority) as 1 | 2 | 3,
      dueAt: actionDueDate ? new Date(actionDueDate).toISOString() : undefined,
      linkedProjectId: actionProject || undefined,
      status: "todo",
      note: actionNote.trim() || undefined,
    };

    addActionItem(newAction);
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      resetForms();
      onOpenChange(false);
    }, 300);
  };

  const handleSubmitBlocker = () => {
    if (!blockerTitle.trim() || !blockerProject) return;

    const newBlocker: Blocker = {
      id: generateId("blk"),
      title: blockerTitle.trim(),
      projectId: blockerProject,
      severity: blockerSeverity as "low" | "medium" | "high",
      dueAt: blockerDueDate ? new Date(blockerDueDate).toISOString() : undefined,
      suggestedNextAction: blockerNextAction.trim() || undefined,
      resolved: false,
    };

    addBlocker(newBlocker);
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      resetForms();
      onOpenChange(false);
    }, 300);
  };

  const handleSubmitEvent = () => {
    if (!eventTitle.trim() || !eventDate) return;

    const startAt = eventTime
      ? `${eventDate}T${eventTime}:00`
      : new Date(eventDate).toISOString();

    const newEvent: TimelineEvent = {
      id: generateId("evt"),
      title: eventTitle.trim(),
      type: eventType as TimelineEvent["type"],
      startAt,
      linkedProjectId: eventProject || undefined,
      critical: eventCritical,
    };

    addTimelineEvent(newEvent);
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      resetForms();
      onOpenChange(false);
    }, 300);
  };

  const handleSubmitFile = () => {
    if (!fileName.trim()) return;

    const validation = validateFileName(fileName);
    if (!validation.valid) return;

    const newFile: FileRecord = {
      id: generateId("file"),
      name: fileName.trim(),
      uploadedAt: new Date().toISOString(),
      type: (fileType as FileRecord["type"]) || fileAnalysis?.type || "other",
      linkedProjectId: fileProject || fileAnalysis?.linkedProjectId || undefined,
      inferredCategory: fileAnalysis?.inferredCategory,
      suggestedAction: fileAnalysis?.suggestedAction,
    };

    addFile(newFile);
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      resetForms();
      onOpenChange(false);
    }, 300);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-hidden p-0">
        <div className="flex flex-col h-full">
          <SheetHeader className="p-6 pb-4 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Add to Dashboard
            </SheetTitle>
            <SheetDescription>
              Create new items for your personal ops system
            </SheetDescription>
          </SheetHeader>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-hidden">
            <TabsList className="grid w-full grid-cols-4 rounded-none border-b bg-transparent p-0">
              <TabsTrigger value="action" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">
                <Target className="w-4 h-4 mr-2" />
                Action
              </TabsTrigger>
              <TabsTrigger value="blocker" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">
                <AlertCircle className="w-4 h-4 mr-2" />
                Blocker
              </TabsTrigger>
              <TabsTrigger value="event" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">
                <Calendar className="w-4 h-4 mr-2" />
                Event
              </TabsTrigger>
              <TabsTrigger value="file" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">
                <FileText className="w-4 h-4 mr-2" />
                File
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto p-6">
              {/* Action Item Tab */}
              <TabsContent value="action" className="mt-0 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="action-title">Title *</Label>
                  <Input
                    id="action-title"
                    placeholder="What needs to be done?"
                    value={actionTitle}
                    onChange={(e) => setActionTitle(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Project</Label>
                    <Select value={actionProject} onValueChange={(v) => v && setActionProject(v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select project..." />
                      </SelectTrigger>
                      <SelectContent>
                        {projects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Priority</Label>
                    <Select value={actionPriority} onValueChange={(v) => v && setActionPriority(v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">P1 - Critical</SelectItem>
                        <SelectItem value="2">P2 - Important</SelectItem>
                        <SelectItem value="3">P3 - Nice to have</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="action-due">Due Date</Label>
                  <Input
                    id="action-due"
                    type="date"
                    value={actionDueDate}
                    onChange={(e) => setActionDueDate(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="action-note">Note</Label>
                  <Textarea
                    id="action-note"
                    placeholder="Additional context..."
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    rows={3}
                  />
                </div>

                <Button
                  onClick={handleSubmitAction}
                  disabled={!actionTitle.trim() || isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? "Adding..." : "Add Action Item"}
                </Button>
              </TabsContent>

              {/* Blocker Tab */}
              <TabsContent value="blocker" className="mt-0 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="blocker-title">Blocker Title *</Label>
                  <Input
                    id="blocker-title"
                    placeholder="What's blocking progress?"
                    value={blockerTitle}
                    onChange={(e) => setBlockerTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Project *</Label>
                  <Select value={blockerProject} onValueChange={(v) => v && setBlockerProject(v)}>
                    <SelectTrigger className={!blockerProject ? "border-rose-300" : ""}>
                      <SelectValue placeholder="Select project..." />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Severity</Label>
                    <Select value={blockerSeverity} onValueChange={(v) => v && setBlockerSeverity(v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="blocker-due">Due Date</Label>
                    <Input
                      id="blocker-due"
                      type="date"
                      value={blockerDueDate}
                      onChange={(e) => setBlockerDueDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="blocker-next">Suggested Next Action</Label>
                  <Input
                    id="blocker-next"
                    placeholder="What would unblock this?"
                    value={blockerNextAction}
                    onChange={(e) => setBlockerNextAction(e.target.value)}
                  />
                </div>

                <Button
                  onClick={handleSubmitBlocker}
                  disabled={!blockerTitle.trim() || !blockerProject || isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? "Adding..." : "Add Blocker"}
                </Button>
              </TabsContent>

              {/* Event Tab */}
              <TabsContent value="event" className="mt-0 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="event-title">Event Title *</Label>
                  <Input
                    id="event-title"
                    placeholder="What's happening?"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Project</Label>
                  <Select value={eventProject} onValueChange={(v) => v && setEventProject(v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select project..." />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Event Type</Label>
                  <Select value={eventType} onValueChange={(v) => v && setEventType(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="meeting">Meeting</SelectItem>
                      <SelectItem value="deadline">Deadline</SelectItem>
                      <SelectItem value="payment">Payment</SelectItem>
                      <SelectItem value="trip">Trip</SelectItem>
                      <SelectItem value="submission">Submission</SelectItem>
                      <SelectItem value="reminder">Reminder</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="event-date">Date *</Label>
                    <Input
                      id="event-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="event-time">Time</Label>
                    <Input
                      id="event-time"
                      type="time"
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="event-critical"
                    checked={eventCritical}
                    onChange={(e) => setEventCritical(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  <Label htmlFor="event-critical" className="font-normal cursor-pointer">
                    Mark as critical
                  </Label>
                </div>

                <Button
                  onClick={handleSubmitEvent}
                  disabled={!eventTitle.trim() || !eventDate || isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? "Adding..." : "Add Event"}
                </Button>
              </TabsContent>

              {/* File Tab */}
              <TabsContent value="file" className="mt-0 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="file-name">File Name *</Label>
                  <Input
                    id="file-name"
                    placeholder="e.g., Costa_Rica_COE_Application.pdf"
                    value={fileName}
                    onChange={(e) => handleFileNameChange(e.target.value)}
                  />
                </div>

                {fileAnalysis && (
                  <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <p className="text-xs font-medium text-blue-900 mb-1">Auto-detected:</p>
                    <div className="flex flex-wrap gap-2">
                      {fileAnalysis.type && (
                        <Badge variant="outline" className="text-xs">Type: {fileAnalysis.type}</Badge>
                      )}
                      {fileAnalysis.inferredCategory && (
                        <Badge variant="outline" className="text-xs">{fileAnalysis.inferredCategory}</Badge>
                      )}
                      {fileAnalysis.linkedProjectId && (
                        <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-200">
                          Project: {projects.find(p => p.id === fileAnalysis.linkedProjectId)?.name}
                        </Badge>
                      )}
                    </div>
                    {fileAnalysis.suggestedAction && (
                      <p className="text-xs text-blue-700 mt-2">
                        → {fileAnalysis.suggestedAction}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>File Type</Label>
                    <Select value={fileType} onValueChange={(v) => v && setFileType(v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pdf">PDF</SelectItem>
                        <SelectItem value="image">Image</SelectItem>
                        <SelectItem value="doc">Document</SelectItem>
                        <SelectItem value="sheet">Spreadsheet</SelectItem>
                        <SelectItem value="slide">Presentation</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Project</Label>
                    <Select value={fileProject} onValueChange={(v) => v && setFileProject(v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select project..." />
                      </SelectTrigger>
                      <SelectContent>
                        {projects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  onClick={handleSubmitFile}
                  disabled={!fileName.trim() || isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? "Adding..." : "Add File Record"}
                </Button>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
}
