"use client";

import { Printer } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label }: { label: string }) {
  return (
    <Button type="button" onClick={() => window.print()} className="gap-2">
      <Printer size={18} aria-hidden="true" />
      {label}
    </Button>
  );
}
