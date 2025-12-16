import { Loader } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingOverlayProps {
  isVisible: boolean;
  message?: string;
  className?: string;
}

export function LoadingOverlay({ isVisible, message = "Loading...", className }: LoadingOverlayProps) {
  if (!isVisible) return null;

  return (
    <div className={cn(
      "fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm",
      className
    )}>
      <div className="bg-white rounded-lg p-6 shadow-lg flex flex-col items-center gap-4">
        <Loader className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-lg font-medium text-slate-900">{message}</p>
      </div>
    </div>
  );
}