import { Camera } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function CameraScanner({
  open,
  onOpenChange,
  videoRef,
  canvasRef,
  isCameraOpen,
  isProcessing,
  detectedItems,
  onStartCamera,
  onStopCamera,
  onCaptureAndDetect,
}) {
  const handleDialogChange = (nextOpen) => {
    if (!nextOpen && isCameraOpen) {
      onStopCamera();
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>AI Camera Food Scanner</DialogTitle>
          <DialogDescription>
            Point your camera at a food item and capture a frame to detect and add it to your inventory.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={onStartCamera} disabled={isCameraOpen}>
              <Camera className="mr-2 h-4 w-4" />
              {isCameraOpen ? "Camera Active" : "Start Camera"}
            </Button>
            <Button type="button" variant="outline" onClick={onStopCamera} disabled={!isCameraOpen}>
              Stop Camera
            </Button>
            <Button
              type="button"
              onClick={onCaptureAndDetect}
              disabled={!isCameraOpen || isProcessing}
            >
              {isProcessing ? "Detecting..." : "Capture & Detect"}
            </Button>
          </div>

          <div className="relative aspect-video rounded-lg overflow-hidden bg-black flex items-center justify-center">
            <video
              ref={videoRef}
              className="absolute inset-0 w-full h-full object-cover"
              playsInline
            />
            {!isCameraOpen && (
              <p className="relative z-10 text-sm text-gray-300">
                Click &quot;Start Camera&quot; to begin scanning
              </p>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {detectedItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">Recently detected:</span>
              {detectedItems.map((entry, idx) => (
                <Badge key={`${entry.item}-${idx}`} variant="secondary">
                  {entry.item} ({Math.round((entry.confidence || 0) * 100)}%)
                </Badge>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
