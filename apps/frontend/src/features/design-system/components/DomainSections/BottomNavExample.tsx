import { BottomNav } from "@/components/hobbyhub/BottomNav"

export function BottomNavExample() {
  return (
    <div className="w-full max-w-sm overflow-hidden rounded-lg border border-border bg-background">
      <BottomNav
        active="discover"
        isSignedIn
        hasNewRequests
      />
    </div>
  )
}
