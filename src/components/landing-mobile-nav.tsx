"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const NAV_LINKS = [
  { href: "#how", label: "Qanday ishlaydi" },
  { href: "#features", label: "Imkoniyatlar" },
  { href: "#pricing", label: "Narxlar" },
  { href: "#faq", label: "Savollar" },
];

export function LandingMobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            size="icon-lg"
            className="min-h-11 min-w-11 md:hidden"
            aria-label="Menyuni ochish"
          />
        }
      >
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="right" className="flex flex-col gap-6 p-6">
        <SheetHeader className="p-0">
          <SheetTitle>Qarz AI</SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-2">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "min-h-11 justify-start text-base"
              )}
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/download"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: "ghost" }),
              "min-h-11 justify-start text-base"
            )}
          >
            Ilovani yuklash
          </Link>
        </nav>
        <Link
          href="/login"
          onClick={() => setOpen(false)}
          className={cn(
            buttonVariants({ variant: "default" }),
            "min-h-11 w-full rounded-full"
          )}
        >
          Telegram orqali kirish
        </Link>
      </SheetContent>
    </Sheet>
  );
}
