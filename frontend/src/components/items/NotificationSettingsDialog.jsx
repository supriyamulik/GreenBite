import { useEffect, useState } from "react";
import { Bell, Clock, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export function NotificationSettingsDialog({
  notificationsEnabled,
  notificationTime,
  isNotificationScheduled,
  onToggleNotifications,
  onSaveSchedule,
  onSendNow,
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [draftTime, setDraftTime] = useState(notificationTime);

  useEffect(() => {
    if (open) {
      setDraftTime({
        hour: notificationTime?.hour || "09",
        minute: notificationTime?.minute || "00",
        period: notificationTime?.period || "AM",
      });
    }
  }, [open, notificationTime]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await onSaveSchedule(draftTime);
      if (saved !== false) {
        setOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setSendingNow(true);
    try {
      await onSendNow();
    } finally {
      setSendingNow(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-3 py-1.5 shadow-sm">
      <Bell
        className={`h-4 w-4 ${notificationsEnabled ? "text-green-600" : "text-muted-foreground"}`}
      />
      <div className="flex items-center gap-2">
        <Switch
          checked={notificationsEnabled}
          onCheckedChange={onToggleNotifications}
          id="notification-toggle"
        />
        <Label htmlFor="notification-toggle" className="text-xs sm:text-sm font-medium cursor-pointer">
          Email Alerts
          {notificationsEnabled &&
            ` (${notificationTime.hour}:${notificationTime.minute} ${notificationTime.period})`}
        </Label>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            <Clock className="mr-1.5 h-3.5 w-3.5" />
            Schedule
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Notification Schedule</DialogTitle>
            <DialogDescription>
              Choose the daily time to receive email reminders for items expiring within 7 days.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-wrap items-center gap-4">
              <Label>Reminder Time</Label>
              <div className="flex gap-2 items-center">
                <Select
                  value={draftTime.hour}
                  onValueChange={(value) => setDraftTime((prev) => ({ ...prev, hour: value }))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue placeholder="Hour" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }, (_, i) => {
                      const val = (i + 1).toString().padStart(2, "0");
                      return (
                        <SelectItem key={val} value={val}>
                          {val}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <span className="text-xl">:</span>
                <Select
                  value={draftTime.minute}
                  onValueChange={(value) => setDraftTime((prev) => ({ ...prev, minute: value }))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue placeholder="Min" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 60 }, (_, i) => {
                      const val = i.toString().padStart(2, "0");
                      return (
                        <SelectItem key={val} value={val}>
                          {val}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <Select
                  value={draftTime.period}
                  onValueChange={(value) => setDraftTime((prev) => ({ ...prev, period: value }))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue placeholder="AM/PM" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AM">AM</SelectItem>
                    <SelectItem value="PM">PM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button type="button" onClick={handleSave} className="flex-1" disabled={saving}>
                {saving
                  ? "Saving..."
                  : isNotificationScheduled
                  ? "Update Schedule"
                  : "Save Schedule"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleSendTest}
                disabled={sendingNow}
              >
                <Send className="mr-1.5 h-3.5 w-3.5" />
                {sendingNow ? "Sending..." : "Send Alert Now"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
