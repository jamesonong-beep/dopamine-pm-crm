"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

interface ResponsiveModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  className?: string
  dismissible?: boolean
}

export function ResponsiveModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  dismissible = true,
}: ResponsiveModalProps) {
  const opener = React.useRef<HTMLElement | null>(null)

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (dismissible || next) onOpenChange(next)
    }}>
      <DialogContent
        showCloseButton={dismissible}
        {...(!description ? { "aria-describedby": undefined } : {})}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        }}
        onCloseAutoFocus={(event) => {
          const target = opener.current
          opener.current = null
          if (!target?.isConnected) return
          event.preventDefault()
          target.focus({ preventScroll: true })
        }}
        className={cn(
          "responsive-modal flex max-h-[90vh] flex-col overflow-hidden bg-white text-[#302822] border-[#e9dfd2] sm:max-w-[660px]",
          className
        )}
      >
        <DialogHeader className="shrink-0 border-b border-[#e9dfd2] pb-3 pr-8 min-w-0">
          <DialogTitle className="text-left text-[#302822]">{title}</DialogTitle>
          {description && (
            <DialogDescription className="text-left text-[#76685e]">
              {description}
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden pt-1">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  )
}
